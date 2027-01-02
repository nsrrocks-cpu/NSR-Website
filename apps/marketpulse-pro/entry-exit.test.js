/* Regression tests for AI entry/exit decision logic. Run: node entry-exit.test.js */
'use strict';
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const store = { mp_sound: 'false' };
const els = {};
function fakeEl(id){ if(!els[id]) els[id]={id,hidden:id==='exitBanner',innerHTML:'',textContent:'',className:'',style:{},dataset:{},addEventListener(){},appendChild(){},scrollIntoView(){},remove(){}}; return els[id]; }
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
    key: i => Object.keys(store)[i] || null,
    get length() { return Object.keys(store).length; },
  },
  document: { getElementById: id => id === 'chartCanvas' ? null : fakeEl(id), createElement: () => fakeEl('tmp'+Math.random()), querySelectorAll: () => [], documentElement: {}, hidden: false },
  navigator: {},
  location: { search: '' },
  URLSearchParams, AbortController, URL,
  fetch: () => Promise.reject(new Error('offline in tests')),
  WebSocket: class { constructor(url) { sandbox.__wsUrls.push(url); this.readyState = 1; } send() {} close() {} },
  __wsUrls: [],
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(__dirname + '/app.js', 'utf8'), sandbox, { filename: 'app.js' });

const MP = sandbox.window.MP;
assert(MP && MP.intradayDecision, 'MP.intradayDecision exported');
const D = MP.intradayDecision;
let n = 0;
function t(name, fn) { fn(); n++; console.log('PASS', n, name); }

// 1 stale >25s blocks even a confirmed trigger
t('stale feed blocks confirmed trigger', () =>
  assert.strictEqual(D({ dir: 1, age: 60, confirmed: true }).kind, 'stale'));
// 2 dead feed >300s (market closed) is NO-TRADE, never TAKE POSITION
t('dead feed >300s is stale NO-TRADE', () => {
  const r = D({ dir: 1, age: 3600, confirmed: true });
  assert.strictEqual(r.kind, 'stale'); assert.match(r.state, /NO-TRADE/);
});
// 3 unknown age is stale
t('unknown tick age is stale', () =>
  assert.strictEqual(D({ dir: -1, age: 9999, confirmed: true }).kind, 'stale'));
// 4 mixed signals NEVER become TAKE, even on a confirmed trigger close
t('conditional + confirmed stays WAIT, never triggered', () =>
  assert.strictEqual(D({ dir: 1, age: 2, confirmed: true, conditional: true }).kind, 'conditional'));
t('conditional + confirmed short stays WAIT', () =>
  assert.strictEqual(D({ dir: -1, age: 2, confirmed: true, conditional: true }).kind, 'conditional'));
// 5 conditional without confirmation stays WAIT watch
t('conditional stays WAIT watch', () =>
  assert.strictEqual(D({ dir: -1, age: 2, conditional: true }).kind, 'conditional'));
// 6 intra-candle cross is GET READY, not triggered
t('crossed unconfirmed is GET READY', () =>
  assert.strictEqual(D({ dir: 1, age: 2, crossed: true }).kind, 'ready'));
// 7 plain wait long / short wording
t('plain WAIT wording both sides', () => {
  assert.match(D({ dir: 1, age: 1 }).state, /long trigger above/);
  assert.match(D({ dir: -1, age: 1 }).state, /short trigger below/);
});
// 8 fresh boundary: 25s ok, 26s stale
t('stale boundary 25s/26s', () => {
  assert.notStrictEqual(D({ dir: 1, age: 25 }).kind, 'stale');
  assert.strictEqual(D({ dir: 1, age: 26 }).kind, 'stale');
});
// 8b open market: lagging tick timestamp + feed answering = delayed WAIT,
// never the NO-TRADE stale zone, and never TAKE even if trigger confirmed
t('delayed tick <=60s + confirmed close may trigger (smaller size), >60 WAIT', () => {
  const r = D({ dir: 1, age: 60, sessionOpen: true, feedAge: 1, confirmed: true });
  assert.strictEqual(r.kind, 'triggered'); assert.match(r.state, /TRIGGERED/); assert.match(r.state, /smaller size/);
  const r61 = D({ dir: 1, age: 61, sessionOpen: true, feedAge: 1, confirmed: true });
  assert.strictEqual(r61.kind, 'delayed'); assert.match(r61.state, /WAIT/); assert.doesNotMatch(r61.state, /TRIGGERED/);
  const r40 = D({ dir: -1, age: 40, sessionOpen: true, feedAge: 1, confirmed: true });
  assert.strictEqual(r40.kind, 'triggered');
  const r40c = D({ dir: 1, age: 40, sessionOpen: true, feedAge: 1, confirmed: true, conditional: true });
  assert.strictEqual(r40c.kind, 'delayed', 'conditional/chop still WAIT on delayed tick');
  const r40u = D({ dir: 1, age: 40, sessionOpen: true, feedAge: 1 });
  assert.strictEqual(r40u.kind, 'delayed', 'no trigger close still WAIT');
});
t('open market tick >120s feed alive is delayed WAIT, no cap', () => {
  for (const age of [121, 180, 900, 3600]) {
    const r = D({ dir: 1, age, sessionOpen: true, feedAge: 1, confirmed: true });
    assert.strictEqual(r.kind, 'delayed', 'age ' + age);
    assert.match(r.state, /tick delayed/); assert.doesNotMatch(r.state, /NO-TRADE|TRIGGERED/);
  }
});
t('negative age (clock skew) is fresh, not stale', () => {
  assert.strictEqual(MP.freshnessBucket({ age: -30, sessionOpen: true, feedAge: 1 }), 'live');
  assert.strictEqual(D({ dir: 1, age: -5, sessionOpen: true, feedAge: 1, confirmed: true }).kind, 'triggered');
});
t('feed stops answering after delayed becomes stale', () =>
  assert.strictEqual(D({ dir: 1, age: 900, sessionOpen: true, feedAge: 30 }).kind, 'stale'));
t('open market feed dead is stale', () =>
  assert.strictEqual(D({ dir: 1, age: 60, sessionOpen: true, feedAge: 30 }).kind, 'stale'));
t('provider-delayed feed (MCX) is delayed WAIT, no tick yet', () =>
  assert.strictEqual(D({ dir: -1, age: 9999, sessionOpen: true, feedAge: 1, delayedFeed: true }).kind, 'delayed'));
t('closed market is MARKET CLOSED, not data stale, even if feed answers', () => {
  const r = D({ dir: 1, age: 3600, sessionOpen: false, feedAge: 1, confirmed: true });
  assert.strictEqual(r.kind, 'closed'); assert.match(r.state, /MARKET CLOSED/);
  assert.doesNotMatch(r.state, /data stale|TRIGGERED/);
});
t('loading first tick is WAIT loading, not stale', () =>
  assert.strictEqual(D({ dir: 1, age: 9999, sessionOpen: true, loading: true, loadingAge: 3 }).kind, 'loading'));
t('fresh tick recovers from delayed to triggered', () =>
  assert.strictEqual(D({ dir: 1, age: 2, sessionOpen: true, feedAge: 0, confirmed: true }).kind, 'triggered'));
t('market session open/closed by exchange', () => {
  const sat = Date.UTC(2027, 0, 2, 6, 0); // Saturday 11:30 IST
  const monIst = Date.UTC(2027, 0, 4, 4, 30); // Monday 10:00 IST
  const monNy = Date.UTC(2027, 0, 4, 15, 0); // Monday 10:00 ET / 20:30 IST
  assert.strictEqual(MP.marketSessionOpen('crypto', 'BTCUSDT', sat), true);
  assert.strictEqual(MP.marketSessionOpen('stock', '^NSEI', sat), false);
  assert.strictEqual(MP.marketSessionOpen('stock', '^NSEI', monIst), true);
  assert.strictEqual(MP.marketSessionOpen('stock', 'AAPL', monNy), true);
  assert.strictEqual(MP.marketSessionOpen('stock', '^NSEI', monNy), false);
  assert.strictEqual(MP.marketSessionOpen('mcom', 'GC=F', sat), false);
});
// 9 alert priority ordering urgent/stop > warn > good
t('alert priority ordering', () => {
  assert(MP.alertPriority('urgent') > MP.alertPriority('warn'));
  assert.strictEqual(MP.alertPriority(false), MP.alertPriority('urgent'));
  assert(MP.alertPriority('warn') > MP.alertPriority(true));
});
// 10 plan freeze: same candle + same direction reuses levels within cap
function candles(base, step, count) {
  const out = []; let p = base;
  for (let i = 0; i < count; i++) { p += step; out.push({ t: 1700000000000 + i * 900000, o: p - step, h: p + 2, l: p - 3, c: p, v: 1000 }); }
  return out;
}
t('trade plan builds and freezes levels briefly', () => {
  const c = candles(100, 1, 80);
  const ind = MP.indicators(c);
  const scores = { overall: 60 };
  const chances = { horizons: [null, { p: 60 }] };
  MP.state.mode = 'crypto'; MP.state.symbol = 'TESTUSDT'; MP.state.tf = '15m';
  const a = MP.tradePlan(c, ind, scores, chances, null);
  assert(a && a.main && a.main.trigger > 0, 'plan built');
  const b = MP.tradePlan(c, ind, scores, chances, null);
  assert.strictEqual(b.main.trigger, a.main.trigger, 'levels frozen within cap');
});
// 11 direction flip re-plans immediately (no frozen WAIT/direction)
t('direction flip re-plans immediately', () => {
  const c = candles(100, 1, 80);
  const ind = MP.indicators(c);
  const up = MP.tradePlan(c, ind, { overall: 60 }, { horizons: [null, { p: 60 }] }, null);
  const down = MP.tradePlan(c, ind, { overall: -60 }, { horizons: [null, { p: 40 }] }, null);
  assert.notStrictEqual(down.dir, up.dir, 'direction updated live');
});
// 12 conditional plan never claims biased direction
t('mixed signals are conditional', () => {
  const c = candles(100, 0.1, 80);
  const ind = MP.indicators(c);
  const p = MP.tradePlan(c, ind, { overall: 0 }, { horizons: [null, { p: 50 }] }, null);
  assert.strictEqual(p.main.conditional, true);
  assert.strictEqual(D({ dir: p.main.dir, age: 1, conditional: p.main.conditional }).kind, 'conditional');
});



// 13 BUY stop-loss fires urgent banner; lower-priority alert queues, not overwrites
t('stop-loss banner not overwritten by good alert', () => {
  MP.state.mode = 'crypto'; MP.state.symbol = 'TESTUSDT'; MP.state.tf = '15m';
  MP.state.meta = { currency: '$' }; MP.state.tradePlan = null; MP.state._exitQueue = []; MP.state._exitPrio = 0;
  fakeEl('exitBanner').hidden = true;
  MP.setPosition({ mode:'crypto', symbol:'TESTUSDT', tf:'15m', dir:1, entry:100, stop:90, target1:115, target2:120, at:Date.now(), peak:0, fired:{} });
  MP.checkPosition(89);
  assert.match(fakeEl('exitBanner').innerHTML, /Stop-loss hit/);
  MP.exitAlert('good news', true);
  assert.match(fakeEl('exitBanner').innerHTML, /Stop-loss hit/, 'urgent banner kept');
  assert.strictEqual(MP.state._exitQueue.length, 1, 'good alert queued');
});
// 14 stop re-arms after recovery and fires again on second hit
t('stop alert re-arms after recovery', () => {
  fakeEl('exitBanner').hidden = true; MP.state._exitPrio = 0; MP.state._exitQueue = [];
  MP.checkPosition(95); // recover >0.25R above stop -> re-arm
  MP.checkPosition(89); // second hit
  assert.match(fakeEl('exitBanner').innerHTML, /Stop-loss hit/);
});
// 15 SHORT target fires; trend flip on wrong timeframe does not
t('short target fires, wrong-TF flip ignored', () => {
  fakeEl('exitBanner').hidden = true; MP.state._exitPrio = 0; MP.state._exitQueue = [];
  MP.setPosition({ mode:'crypto', symbol:'TESTUSDT', tf:'15m', dir:-1, entry:100, stop:110, target1:85, target2:80, at:Date.now(), peak:0, fired:{} });
  MP.state.tf = '1d';
  MP.state.tradePlan = { dir: 1, score: 60, oddsUp: 70, main: {} };
  MP.checkPosition(99); // flip signal but TF mismatch + no price alert
  assert.strictEqual(fakeEl('exitBanner').hidden, true, 'no flip alert from other TF');
  MP.checkPosition(84); // target hit (price-based, always applies)
  assert.match(fakeEl('exitBanner').innerHTML, /Target 1/);
});
// 16 flip on matching TF fires urgent exit
t('trend flip on matching TF fires urgent', () => {
  fakeEl('exitBanner').hidden = true; MP.state._exitPrio = 0; MP.state._exitQueue = [];
  MP.state.tf = '15m';
  MP.setPosition({ mode:'crypto', symbol:'TESTUSDT', tf:'15m', dir:1, entry:100, stop:90, target1:115, target2:120, at:Date.now(), peak:5, fired:{} });
  MP.state.tradePlan = { dir: -1, score: -60, oddsUp: 30, main: {} };
  MP.checkPosition(104);
  assert.match(fakeEl('exitBanner').innerHTML, /Trend reversed/);
});
console.log('Scenario tests done. Total tests:', n);

// 17 watcher: stop-loss fires while viewing ANOTHER symbol (price-based)
t('watcher stop fires for other symbol, flip does not', () => {
  fakeEl('exitBanner').hidden = true; MP.state._exitPrio = 0; MP.state._exitQueue = [];
  MP.state.mode = 'stock'; MP.state.symbol = '^NSEI'; MP.state.tf = '5m';
  MP.setPosition({ mode:'crypto', symbol:'BTCUSDT', tf:'15m', dir:1, entry:100, stop:90, target1:115, target2:120, at:Date.now(), peak:0, fired:{}, cur:'$' });
  MP.checkPosition(89); // no watcher flag + other symbol: must NOT fire on wrong price
  assert.strictEqual(fakeEl('exitBanner').hidden, true, 'wrong-symbol price ignored');
  MP.checkPosition(89, { watcher: true }); // position's own quote via watcher
  assert.match(fakeEl('exitBanner').innerHTML, /Stop-loss hit/);
});
// 18 watcher targets include position + alerts, deduped
t('watcher targets dedupe position and alerts', () => {
  MP.setPosition({ mode:'crypto', symbol:'BTCUSDT', tf:'15m', dir:1, entry:100, stop:90, target1:115, target2:120, at:Date.now(), peak:0, fired:{} });
  MP.state.alerts = [
    { mode:'crypto', symbol:'BTCUSDT', side:'above', price:120 },
    { mode:'stock', symbol:'^NSEI', side:'below', price:25000 }
  ];
  const tg = MP.watcherTargets();
  assert.strictEqual(tg.length, 2);
  assert.strictEqual(tg[0].pos, true);
});
// 19 price alert fires for other symbol via watcher path
t('alert fires for other symbol', () => {
  MP.state.mode = 'stock'; MP.state.symbol = '^NSEI';
  MP.state.alerts = [{ mode:'crypto', symbol:'BTCUSDT', side:'above', price:110 }];
  MP.checkAlerts(111, 'crypto', 'BTCUSDT', '$');
  assert.strictEqual(MP.state.alerts.length, 0, 'fired alert removed');
  MP.state.alerts = [{ mode:'crypto', symbol:'BTCUSDT', side:'above', price:110 }];
  MP.checkAlerts(111); // current-symbol path must not fire BTC alert on Nifty price
  assert.strictEqual(MP.state.alerts.length, 1);
});
// 20 urgent styling for good===false alerts
t('good=false banner is urgent styled', () => {
  fakeEl('exitBanner').hidden = true; MP.state._exitPrio = 0; MP.state._exitQueue = [];
  MP.exitAlert('time exit test', false);
  assert.strictEqual(fakeEl('exitBanner').className, 'urgent');
});
console.log('Watcher tests done. Total tests:', n);

// 22 MCX anchor sanity band: absurd ratio must not rescale history
t('mcx anchor rejects absurd ratio', () => {
  const d = { candles: [{ t: 1, o: 100, h: 101, l: 99, c: 100, v: 1 }], meta: { price: 100 } };
  const out = MP.anchorMcomToTv(JSON.parse(JSON.stringify(d)), { close: 10000 });
  assert.strictEqual(out.candles[0].c, 100, 'history untouched');
  const ok = MP.anchorMcomToTv(JSON.parse(JSON.stringify(d)), { close: 102 });
  assert.strictEqual(Math.round(ok.candles[0].c), 102, 'normal anchor applies');
});
console.log('Anchor tests done. Total tests:', n);

// 23 stocks: renamed Tata Motors resolves to TMPV, universe has no dead ticker
t('tatamotors renamed to TMPV', () => {
  assert.strictEqual(MP.resolveStockLocal('TATAMOTORS'), 'TMPV.NS');
  assert.strictEqual(MP.resolveStockLocal('TATAMOTORS.NS'), 'TMPV.NS');
  assert.strictEqual(MP.resolveStockLocal('Tata Motors Passenger Vehicles'), 'TMPV.NS');
  assert(!MP.STOCK_UNIVERSE.some(x => x[0] === 'TATAMOTORS.NS'), 'dead ticker in universe');
  assert(MP.STOCK_UNIVERSE.some(x => x[0] === 'TMCV.NS'), 'TMCV listed');
});
// 24 stocks: closed-market badge is honest, never LIVE on old tick
t('closed market badge not LIVE', () => {
  const sat = Date.UTC(2027, 0, 2, 6, 0); // Saturday 11:30 IST, NSE closed
  const mon = Date.UTC(2027, 0, 4, 4, 30); // Monday 10:00 IST, NSE open
  assert(/^CLOSED/.test(MP.marketBadgeText('stock', sat - 86400000, 'NSE', '^NSEI', sat)));
  assert(!/STALE/.test(MP.marketBadgeText('stock', sat - 86400000, 'NSE', '^NSEI', sat)));
  assert(/^DELAYED/.test(MP.marketBadgeText('stock', mon - 60000, 'NSE', '^NSEI', mon)));
  assert(/^DELAYED/.test(MP.marketBadgeText('stock', mon - 900000, 'NSE', '^NSEI', mon)), 'open-market old tick is delayed, not stale');
  assert(/^LIVE/.test(MP.marketBadgeText('stock', mon + 30000, 'NSE', '^NSEI', mon)), 'future tick clock skew is live');
});
// 25 stocks: Yahoo daily null-close last row uses meta price, stays latest session
t('yahoo daily null close filled from meta', () => {
  const r = { timestamp: [1000, 2000], meta: { regularMarketPrice: 1230.7 },
    indicators: { quote: [{ open: [1220, 1225], high: [1231, 1230.7], low: [1210, 1217.1], close: [1231, null], volume: [1, 2] }] } };
  const c = MP.parseYahoo(r);
  assert.strictEqual(c.length, 2);
  assert.strictEqual(c[1].c, 1230.7);
});
// 26 stocks: TV ticker uses real exchange (NYSE names not NASDAQ)
t('tv ticker exchange correct', () => {
  assert.strictEqual(MP.tvTickerFor('JPM'), 'NYSE:JPM');
  assert.strictEqual(MP.tvTickerFor('AAPL'), 'NASDAQ:AAPL');
});
// 27 stocks: INR Indian digit grouping
t('inr grouping', () => {
  assert.strictEqual(MP.fmtPrice(120000, '₹'), '₹1,20,000.00');
  assert.strictEqual(MP.fmtPrice(120000, '$'), '$120,000.00');
});
console.log('Stock tests done. Total tests:', n);

// 28 stocks round2: Dow/SBI aliases, prevClose honesty, badge no-tick
t('dow and sbi aliases', () => {
  assert.strictEqual(MP.resolveStockLocal('DOW'), '^DJI');
  assert.strictEqual(MP.resolveStockLocal('SBI'), 'SBIN.NS');
  assert.strictEqual(MP.yahooPrevClose({ chartPreviousClose: 100 }, 110), null);
  assert(/^STALE/.test(MP.marketBadgeText('stock', 0, 'NSE')));
});
console.log('Stock round2 tests done. Total tests:', n);
// 29 experts: refresh "Could not load" transient retry classification
t('transient load error retry classification', () => {
  assert.strictEqual(MP.isTransientLoadError(new Error('All stock data routes failed')), true);
  assert.strictEqual(MP.isTransientLoadError(new Error('HTTP 429: slow down')), true);
  assert.strictEqual(MP.isTransientLoadError(new Error('The operation was aborted')), true);
  assert.strictEqual(MP.isTransientLoadError(new Error('HTTP 404: not found')), false);
  assert.strictEqual(MP.isTransientLoadError(new Error('Invalid symbol')), false);
});
// 30 experts: MCX session gate (Sat closed, Mon 10:00 IST open)
t('mcx session open gate', () => {
  assert.strictEqual(MP.mcxSessionOpen(Date.UTC(2027, 0, 2, 5, 0)), false); // Sat 10:30 IST
  assert.strictEqual(MP.mcxSessionOpen(Date.UTC(2027, 0, 4, 4, 30)), true); // Mon 10:00 IST
  assert.strictEqual(MP.mcxSessionOpen(Date.UTC(2027, 0, 4, 19, 0)), false); // Tue 00:30 IST
});
console.log('Expert tests done. Total tests:', n);

// 31 audit: wsTick for another symbol is dropped, never paints this chart
t('wsTick wrong symbol dropped', () => {
  MP.state.mode = 'crypto'; MP.state.symbol = 'BTCUSDT'; MP.state.liveWs = null;
  MP.WS.sym = 'ETHUSDT'; MP.WS.mode = 'crypto';
  MP.wsTick(9999, Date.now());
  assert.strictEqual(MP.state.liveWs, null, 'foreign tick ignored');
  MP.WS.sym = null; MP.WS.mode = null;
});
// 32 audit: timestamp-less stock tick never fabricates freshness
t('applyLiveTick no exchange time = stale, no update', () => {
  MP.state.mode = 'stock'; MP.state.symbol = '^NSEI'; MP.state.paused = false; MP.state._loading = false;
  MP.state.candles = [{ t: Date.now() - 300000, o: 100, h: 101, l: 99, c: 100, v: 1 }];
  MP.state.meta = { price: 100, liveTime: 123456789 };
  MP.applyLiveTick(101, null, { source: 'TV' });
  assert.strictEqual(MP.state.meta.price, 100);
  assert.strictEqual(MP.state.meta.liveTime, 123456789, 'liveTime not fabricated');
});
// 33 audit: chance=null bracket must NOT TAKE
t('verdict TAKE gate: null chance is WAIT, calibrated conf52/chance40', () => {
  const T = '🟢 TRIGGERED — long plan active';
  assert.strictEqual(MP.verdictTakeAllowed(T, 60, false, null), false);
  assert.strictEqual(MP.verdictTakeAllowed(T, 60, false, 39), false, 'chance<40 WAIT');
  assert.strictEqual(MP.verdictTakeAllowed(T, 60, false, 40), true, 'chance 40 = 1.5R breakeven');
  assert.strictEqual(MP.verdictTakeAllowed(T, 52, false, 50), true, 'conf 52 TAKE');
  assert.strictEqual(MP.verdictTakeAllowed(T, 51, false, 50), false, 'conf<52 WAIT');
  assert.strictEqual(MP.verdictTakeAllowed(T, 52, false, 50, { mtfNeutral: true }), false, 'MTF neutral needs 53');
  assert.strictEqual(MP.verdictTakeAllowed(T, 53, false, 50, { mtfNeutral: true }), true);
  assert.strictEqual(MP.verdictTakeAllowed('👀 WAIT — long trigger above', 60, false, 60), false);
  // soft hit-ratio gate: losing bucket acc>=45 can TAKE clear move; hard only acc<45 & conf<55
  assert.strictEqual(MP.verdictTakeAllowed(T, 56, false, 50, { gateAcc: 47.2 }), true, 'BankNifty-like gate soft');
  assert.strictEqual(MP.verdictTakeAllowed(T, 56, false, 50, { gateAcc: 43 }), true, 'acc<45 but conf>=55 clear move');
  assert.strictEqual(MP.verdictTakeAllowed(T, 54, false, 50, { gateAcc: 43 }), false, 'acc<45 & conf<55 hard block');
  // evidence Low = 1pp penalty when trigger+score agree, block otherwise
  assert.strictEqual(MP.verdictTakeAllowed(T, 54, true, 50, { scoreAgree: true }), true);
  assert.strictEqual(MP.verdictTakeAllowed(T, 52, true, 50, { scoreAgree: true }), false, 'penalty pulls to 51');
  assert.strictEqual(MP.verdictTakeAllowed(T, 60, true, 50, { scoreAgree: false }), false);
});
// 34 audit: proven gate needs n>=300 when sample size known
t('aiHasEdge n>=300 gate', () => {
  assert.strictEqual(MP.aiHasEdge(0.05, 0.6, 55, 50, 100), false);
  assert.strictEqual(MP.aiHasEdge(0.05, 0.6, 55, 50, 300), true);
  assert.strictEqual(MP.aiHasEdge(0.05, 0.6, 55, 50), true, 'legacy no-n call unchanged');
});
// 35 audit: deep-link canonicalisation
t('canonicalDeepLink btc/SILVER/BankNifty aliases -> ^NSEBANK, quoted pairs intact', () => {
  const a = MP.canonicalDeepLink('crypto', 'btc'); assert.strictEqual(a.mode + '|' + a.symbol, 'crypto|BTCUSDT');
  const b = MP.canonicalDeepLink('mcom', 'SILVER'); assert.strictEqual(b.mode + '|' + b.symbol, 'mcom|SI=F');
  for (const alias of ['^NSEBANK', 'NSEBANK', 'BANKNIFTY', 'NIFTYBANK', '^NIFTYBANK']) {
    const c = MP.canonicalDeepLink('stock', alias);
    assert.strictEqual(c.mode + '|' + c.symbol, 'stock|^NSEBANK', alias);
    assert.strictEqual(MP.normalizeSymbol('stock', alias), '^NSEBANK', 'normalize ' + alias);
  }
  assert.strictEqual(MP.canonicalDeepLink('crypto', 'ETHBTC').symbol, 'ETHBTC', 'no USDT appended to BTC-quoted pair');
  assert.strictEqual(MP.canonicalDeepLink('crypto', 'ETHUSDC').symbol, 'ETHUSDC');
  assert.ok(MP.STOCK_UNIVERSE.some(x => x[0] === '^NSEBANK'), 'universe uses Yahoo symbol');
  assert.ok(!MP.STOCK_UNIVERSE.some(x => x[0] === '^NIFTYBANK'));
  assert.strictEqual(MP.TV_INDEX_MAP['^NSEBANK'].ticker, 'NSE:BANKNIFTY');
  assert.strictEqual(MP.optionsSymbolFor('stock', '^NSEBANK'), 'BANKNIFTY');
  assert.strictEqual(MP.isIndianSymbol('stock', '^NSEBANK'), true);
});
// 36 audit: alert dedupe across add paths
t('addPriceAlert dedupes mode+symbol+side+price', () => {
  MP.state.mode = 'crypto'; MP.state.symbol = 'BTCUSDT'; MP.state.meta = { currency: '$' }; MP.state.alerts = [];
  assert.strictEqual(MP.addPriceAlert('crypto', 'BTCUSDT', 'above', 100), true);
  assert.strictEqual(MP.addPriceAlert('crypto', 'BTCUSDT', 'above', 100), false);
  assert.strictEqual(MP.addPriceAlert('crypto', 'BTCUSDT', 'below', 100), true);
  assert.strictEqual(MP.state.alerts.length, 2);
});
// 37 audit: Binance cache age cap
t('cachedBinanceKlines age cap', () => {
  store['mp_kl_BTCUSDT_1d'] = JSON.stringify({ at: Date.now() - 60 * 60000, rows: [{ t: 1, c: 1 }] });
  assert.strictEqual(MP.cachedBinanceKlines('BTCUSDT', '1d'), null, 'hour-old cache is dead');
  store['mp_kl_BTCUSDT_1d'] = JSON.stringify({ at: Date.now() - 60000, rows: [{ t: 1, c: 1 }] });
  assert.ok(MP.cachedBinanceKlines('BTCUSDT', '1d'), 'fresh cache usable as last resort');
});
console.log('Audit tests done. Total tests:', n);

// 39 hit-rate line always visible, even while building
t('hitRateLine visible while building and when ready', () => {
  assert.match(MP.hitRateLine({ chance: null, chanceN: 0 }, { n: 0, hits: 0 }, null), /still building/);
  const ready = MP.hitRateLine({ chance: 54, chanceN: 120 }, { n: 50, hits: 27 }, { n: 10, hits: 6 });
  assert.match(ready, /Past calls right: 54% of 50/);
  assert.match(ready, /target before stop: 54% of 120 past tries/);
  assert.match(ready, /live calls right: 60% of 10/);
  assert.match(ready, /not a guarantee/);
  const withServer = MP.hitRateLine({ chance: 54, chanceN: 120 }, { n: 50, hits: 27 }, null, null, { acc: 51.2, n: 1200 });
  assert.match(withServer, /Past calls right: 51\.2% of 1200/);
});
// 40 trigger anchored to closed candle: forming-candle price move must not move it
t('trigger does not chase live price', () => {
  MP.state.mode = 'crypto'; MP.state.symbol = 'TESTUSDT'; MP.state.tf = '15m'; MP.state._stablePlan = null;
  const c = candles(100, 1, 80);
  const ind = MP.indicators(c);
  const a = MP.tradePlan(c, ind, { overall: 60 }, { horizons: [null, { p: 60 }] }, null);
  const c2 = c.map(x => ({ ...x })); c2[c2.length - 1].c += 10; c2[c2.length - 1].h += 10;
  MP.state._stablePlan = null;
  const b = MP.tradePlan(c2, MP.indicators(c2), { overall: 60 }, { horizons: [null, { p: 60 }] }, null);
  assert.strictEqual(b.main.trigger, a.main.trigger, 'trigger fixed level, not price-chasing');
  assert.ok(a.main.triggerSrc, 'trigger source labelled');
  assert.strictEqual(a.triggerRefClose, c[c.length - 3].c, 'anchored before last closed candle');
});
// 41 directional and conditional use the same trigger rule (no jump on flip to conditional)
t('bull/bear triggers consistent both plan kinds', () => {
  MP.state._stablePlan = null;
  const c = candles(100, 0.1, 80);
  const p = MP.tradePlan(c, MP.indicators(c), { overall: 0 }, { horizons: [null, { p: 50 }] }, null);
  assert.ok(p.bull.trigger > p.triggerRefClose && p.bear.trigger < p.triggerRefClose);
  assert.strictEqual(p.main.trigger, p.main.dir > 0 ? p.bull.trigger : p.bear.trigger);
});
// 42 simulateHold ATR-scaling: wild-regime brackets use then-ATR, not today's
t('simulateHold atr-scaled brackets', () => {
  const c = candles(100, 0, 60).map((x, i) => ({ ...x, o: 100, h: 101, l: 99, c: 100 }));
  const atrs = c.map(() => 1);
  const sim = MP.simulateHold(c, 2, 3, 1, 120, atrs, 2, 3);
  assert.ok(sim && sim.wins + sim.losses + sim.open > 0);
  assert.strictEqual(sim.winProb, null, 'range-bound: neither 2ATR stop nor 3ATR target hit = unresolved, not fake hit-rate');
});
console.log('Hit-rate/trigger tests done. Total tests:', n);

// 43 India time always IST (06:00 UTC = 11:30 IST), whatever symbol/viewer tz
t('fmtIstHms always Asia/Kolkata', () => {
  assert.strictEqual(MP.fmtIstHms(Date.UTC(2027, 0, 2, 6, 0, 0)), '11:30:00');
  assert.strictEqual(MP.fmtIstHms(Date.UTC(2027, 0, 2, 18, 45, 5)), '00:15:05');
});
// 44 older tick never overwrites newer price (parallel 1s races out of order)
t('applyLiveTick monotonic: older tick dropped', () => {
  MP.state.mode = 'crypto'; MP.state.symbol = 'BTCUSDT'; MP.state.tf = '15m'; MP.state.paused = false; MP.state._loading = false;
  const now = Date.now();
  MP.state.candles = [{ t: now - 900000, o: 100, h: 101, l: 99, c: 100, v: 1 }, { t: now - 1000, o: 100, h: 102, l: 99, c: 101, v: 1 }];
  MP.state.meta = { price: 100, currency: '$' }; MP.state.lastTickAt = null;
  MP.applyLiveTick(105, now, { source: 'Binance WS' });
  assert.strictEqual(MP.state.meta.price, 105);
  MP.applyLiveTick(90, now - 5000, { source: 'Binance 1s' });
  assert.strictEqual(MP.state.meta.price, 105, 'older tick ignored');
  assert.strictEqual(MP.state.lastTickAt, now);
});
console.log('Live IST/1s tests done. Total tests:', n);

// 45 what-if buy/sell now: up/down chances mirror, levels correct side
t('whatIfText buy/sell now chances and levels', () => {
  const buy = MP.whatIfText(1, 100, 2, 54, 48, '$');
  assert.match(buy, /BUY now @ \$100\.00 — chance this candle closes above previous close 54% \(not profit chance from here\) · target-before-stop 48% · stop \$96\.00 \/ target \$106\.00/);
  const sell = MP.whatIfText(-1, 100, 2, 54, 44, '$');
  assert.match(sell, /SELL now @ \$100\.00 — chance this candle closes below previous close 46% \(not profit chance from here\) · target-before-stop 44% · stop \$104\.00 \/ target \$94\.00/);
  assert.match(MP.whatIfText(1, 100, 2, null, null, '$'), /closes above previous close building · target-before-stop building/);
});

t('full-audit: whatIf stop never negative on huge ATR', () => {
  assert.doesNotMatch(MP.whatIfText(1, 10, 8, 54, 48, '$'), /stop \$-/);
});
console.log('Full-audit tests done. Total tests:', n);


// ---- live/wait round ----
t('worker taxonomy buckets match server memory keys', () => {
  const flat = [];
  for (let i = 0; i < 30; i++) flat.push({ t: i * 300000, o: 100, h: 101, l: 99, c: 100, v: 1 });
  const strong = flat.concat([{ t: 30 * 300000, o: 100, h: 110.2, l: 99.9, c: 110, v: 1 }]);
  assert.strictEqual(MP.workerPatternAt(strong, 30), 'breakout20');
  const inside = flat.concat([{ t: 30 * 300000, o: 100, h: 100.5, l: 99.5, c: 100.2, v: 1 }]);
  assert.strictEqual(MP.workerPatternAt(inside, 30), 'inside-bar');
  assert.strictEqual(MP.workerPatternAt(flat, 5), 'none');
  const up = [];
  for (let i = 0; i < 60; i++) up.push({ t: i * 300000, o: 100 + i, h: 101 + i, l: 99 + i, c: 100 + i, v: 1 });
  assert.strictEqual(MP.workerRegimeAt(up, 59), 'bulltrend');
  const dn = up.slice().reverse().map((c, i) => ({ ...c, t: i * 300000 }));
  assert.strictEqual(MP.workerRegimeAt(dn, 59), 'beartrend');
  assert.strictEqual(MP.workerRegimeAt(flat, 29), 'range');
});
t('liveTakeOk window 0.5 ATR + RR>=1.0', () => {
  MP.state.tradePlan = { atr: 10, main: { trigger: 100, stop: 90, target1: 115 } };
  MP.state.meta = { price: 104 }; // beyond 0.4 ATR (old 0.35 blocked), RR 11/14<1? reward 11 risk 14 -> false
  assert.strictEqual(MP.liveTakeOk(1), false, 'RR<1 blocks');
  MP.state.tradePlan = { atr: 10, main: { trigger: 100, stop: 95, target1: 115 } };
  MP.state.meta = { price: 104.9 };
  assert.strictEqual(MP.liveTakeOk(1), true, 'within 0.5 ATR, RR>=1');
  MP.state.meta = { price: 105.1 };
  assert.strictEqual(MP.liveTakeOk(1), false, 'beyond 0.5 ATR chasing');
  MP.state.meta = { price: 99 };
  assert.strictEqual(MP.liveTakeOk(1), false, 'fell back through trigger');
});
t('checkAlerts fresh watcher quote not blocked by old lastTickAt', () => {
  MP.state.mode = 'stock'; MP.state.symbol = '^NSEI'; MP.state.meta = { currency: '' };
  MP.state.lastTickAt = Date.now() - 3600000; // stale on-screen tick
  MP.state.alerts = [{ mode: 'stock', symbol: '^NSEI', side: 'above', price: 100 }];
  MP.checkAlerts(101, 'stock', '^NSEI', '', false);
  assert.strictEqual(MP.state.alerts.length, 1, 'stale guard blocks unfresh');
  MP.checkAlerts(101, 'stock', '^NSEI', '', true);
  assert.strictEqual(MP.state.alerts.length, 0, 'fresh watcher quote fires');
});
console.log('Live/wait round tests done. Total tests:', n);

// 38 audit async: background crypto load must not hijack main WS; main load does connect
(async () => {
  MP.state.mode = 'crypto'; MP.state.symbol = 'BTCUSDT';
  sandbox.__wsUrls.length = 0;
  await MP.loadCandles('crypto', 'ETHUSDT', '1d', { background: true }).catch(() => null);
  assert.strictEqual(sandbox.__wsUrls.length, 0, 'background load created no WebSocket');
  await MP.loadCandles('crypto', 'BTCUSDT', '1d').catch(() => null);
  assert.ok(sandbox.__wsUrls.some(u => /btcusdt/i.test(u)), 'main symbol load connects WS: ' + sandbox.__wsUrls.join(','));
  n++; console.log('PASS', n, 'audit: background load no WS hijack, main load connects');
  // watcher stock quote: Yahoo only, never TradingView scanner race
  const urls = [];
  const realFetch = sandbox.fetch;
  sandbox.fetch = (url) => {
    urls.push(String(url));
    const payload = { chart: { result: [{ meta: { regularMarketPrice: 25000, regularMarketTime: Math.floor(Date.now() / 1000) } }] } };
    return Promise.resolve({ ok: true, json: async () => payload, text: async () => '' });
  };
  const wq = await MP.fetchQuoteFor('stock', '^NSEI');
  sandbox.fetch = realFetch;
  assert.strictEqual(wq, 25000, 'fresh Yahoo watcher quote returned');
  assert.ok(!urls.some(u => /tradingview/i.test(u)), 'no TV scanner in watcher race: ' + urls.join(','));
  n++; console.log('PASS', n, 'watcher fetchQuoteFor Yahoo-only, no TV race');
  console.log('All audit async tests passed. Total tests:', n);
})().catch((e) => { console.error('AUDIT ASYNC FAIL', e); process.exit(1); });

// Simple-first round: plain next action + honest freshness badge
t('simpleNextAction: closed/take/notrade/get-ready/wait wording', () => {
  assert.match(MP.simpleNextAction('notrade', '🔒 MARKET CLOSED — no trade until reopen'), /do nothing.*reopen/i);
  assert.match(MP.simpleNextAction('take', 'TAKE POSITION'), /stop-loss.*mark your position/i);
  assert.match(MP.simpleNextAction('notrade', 'NO-TRADE — price not updating'), /do not enter/i);
  assert.match(MP.simpleNextAction('wait', '🟠 GET READY — wait for candle close'), /only if this candle closes beyond/i);
  assert.match(MP.simpleNextAction('wait', 'WAIT — no clear move yet'), /do nothing now/i);
});
t('simpleFreshText: live/closed/stale/delayed never fake-live', () => {
  const ts = Date.now();
  assert.match(MP.simpleFreshText('live', ts, 1), /LIVE.*IST/);
  assert.match(MP.simpleFreshText('closed', ts, 9999), /MARKET CLOSED.*last price/);
  assert.match(MP.simpleFreshText('stale', ts, 300), /NOT UPDATING/);
  assert.match(MP.simpleFreshText('delayed', ts, 40), /DELAYED 40s/);
  assert.doesNotMatch(MP.simpleFreshText('closed', ts, 9999), /🟢 LIVE/);
});
t('simple view is ON by default (new storage key)', () => {
  assert.strictEqual(MP.state.simpleView, true);
});
console.log('Simple-first tests done. Total tests:', n);
t('simpleSourceText: relay labelled honestly, never direct NSE/MCX', () => {
  assert.match(MP.simpleSourceText('stock'), /Yahoo relay — not direct NSE/);
  assert.match(MP.simpleSourceText('mcom'), /not direct MCX/);
  assert.match(MP.simpleSourceText('crypto'), /Binance/);
});
console.log('Source-label test done. Total tests:', n);
t('all major Indian indices: aliases + deep links + Saturday closed', () => {
  const cases = [['NIFTY','^NSEI'],['BANKNIFTY','^NSEBANK'],['SENSEX','^BSESN'],
    ['FINNIFTY','NIFTY_FIN_SERVICE.NS'],['MIDCAP 100','NIFTY_MIDCAP_100.NS'],
    ['NIFTY 100','^CNX100'],['SMALLCAP 100','^CNXSC'],['INDIA VIX','^INDIAVIX']];
  for (const [alias, sym] of cases) {
    assert.strictEqual(MP.INDEX_ALIASES[alias], sym, alias);
    const dl = MP.canonicalDeepLink('crypto', alias); assert.strictEqual(dl.mode + '|' + dl.symbol, 'stock|' + sym, alias + ' deep link');
    assert.strictEqual(MP.isIndianSymbol('stock', sym), true, sym + ' Indian session');
    // Saturday 2027-01-02 12:00 IST = 06:30 UTC: every index closed, honestly
    assert.strictEqual(MP.marketSessionOpen('stock', sym, Date.UTC(2027, 0, 2, 6, 30)), false, sym + ' Saturday closed');
    // Monday 2027-01-04 10:00 IST = 04:30 UTC: session open
    assert.strictEqual(MP.marketSessionOpen('stock', sym, Date.UTC(2027, 0, 4, 4, 30)), true, sym + ' Monday open');
  }
});
console.log('Indian indices test done. Total tests:', n);

t('full session view: 1m Nifty shows whole 09:15-15:30 session, not 200', () => {
  const mk=(day,h,m)=>({t:Date.UTC(2027,0,day,h-5,m-30),o:100,h:101,l:99,c:100,v:1}); // IST = UTC+5:30
  const cs=[];
  for(let m=0;m<375;m+=5) cs.push(mk(1,9,15+m)); // Thu 5m full session 75
  for(let m=0;m<375;m++) cs.push(mk(4,9,15+m));  // Mon 1m full session 375
  cs.push(mk(4,15,35)); // post-close print
  const v=MP.fullSessionView(cs,'stock','^NSEI','1m');
  assert.strictEqual(v.count,376); assert.strictEqual(v.firstMin,555); assert.strictEqual(v.postClose,true);
  assert.match(MP.sessionCoverageText(v,'1m'),/Full session.*09:15.*post-close/);
  const v5=MP.fullSessionView(cs.slice(0,75),'stock','^BSESN','5m');
  assert.strictEqual(v5.count,75); assert.strictEqual(v5.openMissing,false);
});
t('full session view: missing open is flagged, crypto is 24h', () => {
  const mk=(h,m)=>({t:Date.UTC(2027,0,4,h-5,m-30),o:1,h:1,l:1,c:1,v:1});
  const v=MP.fullSessionView([mk(9,30),mk(15,25)],'stock','NIFTY_FIN_SERVICE.NS','5m');
  assert.strictEqual(v.openMissing,true);
  const now=Date.UTC(2027,0,2,12,0), cc=[];
  for(let i=0;i<200;i++) cc.push({t:now-(199-i)*900000,o:1,h:1,l:1,c:1,v:1});
  assert.strictEqual(MP.fullSessionView(cc,'crypto','BTCUSDT','15m').count,97);
});
console.log('Full-session tests done. Total tests:', n);

t('UX review: planCopyText has verdict, levels and honesty line', () => {
  const txt = MP.planCopyText({ symbol: 'NIFTY 50 · 15M', price: '25,275', verdict: 'WAIT — no clear move yet', entry: '25,350', stop: '25,200', target: '25,500', next: 'Next: do nothing now.' });
  assert.match(txt, /WAIT/); assert.match(txt, /Entry trigger: 25,350/);
  assert.match(txt, /Stop-loss: 25,200/); assert.match(txt, /not a guarantee/);
  assert.strictEqual(MP.planCopyText({}).includes('undefined'), false);
});
t('UX review: currencyTotals never sums rupees and dollars together', () => {
  const t2 = MP.currencyTotals([
    { cur: '₹', cost: 1000, val: 1100 }, { cur: '₹', cost: 500, val: 450 },
    { cur: '$', cost: 200, val: 260 }, { cur: '', cost: 9, val: 9 }, null,
  ]);
  assert.strictEqual(t2['₹'].cost, 1500); assert.strictEqual(t2['₹'].pnl, 50);
  assert.strictEqual(t2['$'].pnl, 60); assert.strictEqual(Object.keys(t2).length, 2);
});
console.log('UX team review tests done. Total tests:', n);
