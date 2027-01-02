/* MarketPulse — volatile crypto suggestions + live prices in search suggestions.
   Live data: Binance public ticker/24hr. Verdict is a simple momentum read,
   capped honestly (50-65%). Not financial advice, no guarantee. */
(function () {
'use strict';
var STABLE = { USDC:1, FDUSD:1, TUSD:1, DAI:1, USDP:1, BUSD:1, EUR:1, GBP:1, AEUR:1, XUSD:1, USDE:1, PYUSD:1, USD1:1, RLUSD:1, USDT:1 };
var tickers = {}, lastFetch = 0, fetching = null, attemptedSuggest = {}, renderSeq = 0;
function fetchT(url, ms) { var c = new AbortController(); var t = setTimeout(function(){c.abort();}, ms||8000); return fetch(url,{signal:c.signal}).then(function(r){clearTimeout(t);return r;},function(e){clearTimeout(t);throw e;}); }

function fmtPrice(v) {
  v = +v; if (!isFinite(v)) return '—';
  if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (v >= 1) return '$' + v.toFixed(2);
  if (v >= 0.01) return '$' + v.toFixed(4);
  return '$' + Number(v.toPrecision(4)).toString();
}
function fmtPct(v) { v = +v; if (!isFinite(v)) return '—'; return (v >= 0 ? '+' : '') + v.toFixed(2) + '%'; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]; }); }

function fetchTickers(force) {
  if (!force && Date.now() - lastFetch < 20000 && Object.keys(tickers).length) return Promise.resolve(tickers);
  if (fetching) return fetching;
  fetching = fetchT('https://api.binance.com/api/v3/ticker/24hr', 8000)
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (arr) { if (!Array.isArray(arr)) throw new Error('binance restricted'); return arr; })
    .catch(function () { /* Binance blocked in some regions — Bybit fallback, same shape */
      return fetchT('https://api.bybit.com/v5/market/tickers?category=spot', 8000)
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) {
          return ((j.result && j.result.list) || []).map(function (t) {
            return { symbol: t.symbol, lastPrice: t.lastPrice, highPrice: t.highPrice24h,
              lowPrice: t.lowPrice24h, priceChangePercent: (+t.price24hPcnt * 100),
              quoteVolume: t.turnover24h, prevPrice1h: t.prevPrice1h };
          });
        });
    })
    .then(function (arr) {
      tickers = {}; arr.forEach(function (t) { tickers[t.symbol] = t; });
      lastFetch = Date.now(); fetching = null; return tickers;
    })
    .catch(function (e) { fetching = null; throw e; });
  return fetching;
}

/* Momentum verdict: 24h change + where price sits in the 24h range.
   Chance is capped at 65% — volatile coins reverse fast. */
function verdict(t, chg1h) {
  var chg = +t.priceChangePercent, hi = +t.highPrice, lo = +t.lowPrice, last = +t.lastPrice;
  var pos = hi > lo ? (last - lo) / (hi - lo) : 0.5; // 0 = at low, 1 = at high
  var score = chg * 1.6 + (pos - 0.5) * 22 + (isFinite(chg1h) ? chg1h * 6 : 0);
  if (score >= 7) return { label: 'BUY watch', cls: 'buy', chance: Math.min(65, Math.round(52 + score * 0.55)) };
  if (score <= -7) return { label: 'SELL watch', cls: 'sell', chance: Math.min(65, Math.round(52 - score * 0.55)) };
  return { label: 'WAIT', cls: 'wait', chance: 50 };
}

function loadCoin(sym) {
  var tab = document.getElementById('tabCrypto');
  if (tab && !tab.classList.contains('on')) tab.click();
  var inp = document.getElementById('searchInput');
  var btn = document.getElementById('searchBtn');
  if (inp) inp.value = sym;
  if (btn) btn.click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function candidates() {
  return Object.keys(tickers).map(function (s) { return tickers[s]; })
    .filter(function (t) {
      if (!/USDT$/.test(t.symbol)) return false;
      var base = t.symbol.replace(/USDT$/, '');
      if (STABLE[base] || /^(BTC|ETH|BNB|XRP|ADA|DOT|LINK|LTC|SOL|DOGE|TRX|EOS|BCH|XTZ|ATOM)(UP|DOWN)$/.test(base) || /(BULL|BEAR)$/.test(base)) return false;
      return +t.quoteVolume > 10000000 && +t.lowPrice > 0;
    })
    .map(function (t) {
      var range = (+t.highPrice - +t.lowPrice) / +t.lowPrice * 100;
      var chg1h = NaN;
      if (+t.prevPrice1h > 0) chg1h = (+t.lastPrice - +t.prevPrice1h) / +t.prevPrice1h * 100; /* Bybit */
      else if (+t.weightedAvgPrice > 0) chg1h = (+t.lastPrice - +t.weightedAvgPrice) / +t.weightedAvgPrice * 100; /* fallback proxy */
      return { t: t, range: range, chg1h: chg1h,
        volScore: range * Math.log10(+t.quoteVolume) };
    })
    /* Slow movers removed: tiny 24h range AND tiny 24h change = not shown at all */
    .filter(function (r) { return r.range >= 2.5 || Math.abs(+r.t.priceChangePercent) >= 2; });
}

/* True 1h change for the most active candidates — one Binance rolling-window call.
   Falls back silently to the proxy above if blocked/unavailable. */
function fetch1h(rows) {
  var syms = rows.slice().sort(function (a, b) {
      return (Math.abs(+b.t.priceChangePercent) + b.range) - (Math.abs(+a.t.priceChangePercent) + a.range);
    }).slice(0, 40).map(function (r) { return r.t.symbol; });
  if (!syms.length) return Promise.resolve(rows);
  var url = 'https://api.binance.com/api/v3/ticker?windowSize=1h&symbols=' +
    encodeURIComponent(JSON.stringify(syms));
  return fetchT(url, 6000).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (arr) {
      if (!Array.isArray(arr)) throw new Error('restricted');
      var by = {}; arr.forEach(function (x) { by[x.symbol] = +x.priceChangePercent; });
      rows.forEach(function (r) { if (isFinite(by[r.t.symbol])) r.chg1h = by[r.t.symbol]; });
      return rows;
    }).catch(function () { return rows; });
}

function cardHtml(r, meta) {
  var t = r.t, v = verdict(t, r.chg1h), chg = +t.priceChangePercent;
  return '<button type="button" class="volcard" data-sym="' + esc(t.symbol) + '" title="Tap to load ' + esc(t.symbol) + '">' +
    '<span class="volsym">' + esc(t.symbol.replace(/USDT$/, '')) + '<small>/USDT</small></span>' +
    '<span class="volprice">' + fmtPrice(t.lastPrice) + ' <b class="' + (chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(chg) + '</b></span>' +
    '<span class="volmeta">' + meta + '</span>' +
    '<span class="volpill ' + v.cls + '">' + v.label + ' · ' + v.chance + '% chance</span></button>';
}

function fillRow(id, rows, metaFn, emptyMsg) {
  var box = document.getElementById(id);
  if (!box) return;
  box.innerHTML = rows.length ? rows.map(function (r) { return cardHtml(r, metaFn(r)); }).join('')
    : '<span class="muted small">' + emptyMsg + '</span>';
  Array.prototype.forEach.call(box.querySelectorAll('.volcard'), function (b) {
    b.addEventListener('click', function () { loadCoin(b.getAttribute('data-sym')); });
  });
}

function renderVolatile() {
  if (!document.getElementById('volatileList')) return;
  var seq = ++renderSeq;
  var rows = candidates();
  fetch1h(rows).then(function (rows) {
    if (seq !== renderSeq) return; // older slow render must not overwrite newer
    /* Row 1 — Volatile (24h range): only the top few, slow ones already removed */
    var volatile = rows.slice().sort(function (a, b) { return b.volScore - a.volScore; }).slice(0, 6);
    var inVol = {}; volatile.forEach(function (r) { inVol[r.t.symbol] = 1; });
    /* Row 2 — Fast Movers (1h momentum): more coins, slow 1h movers removed */
    var fast = rows.filter(function (r) { return !inVol[r.t.symbol] && isFinite(r.chg1h); })
      .sort(function (a, b) {
        return Math.abs(b.chg1h) * Math.log10(+b.t.quoteVolume) -
               Math.abs(a.chg1h) * Math.log10(+a.t.quoteVolume);
      });
    var moving = fast.filter(function (r) { return Math.abs(r.chg1h) >= 0.3; });
    fast = (moving.length >= 8 ? moving : fast).slice(0, 15);
    fillRow('volatileList', volatile, function (r) {
      return '24h range ' + r.range.toFixed(1) + '% · Vol $' + Math.round(+r.t.quoteVolume / 1e6) + 'M';
    }, 'No volatile coins right now.');
    fillRow('fastList', fast, function (r) {
      return '1h <b class="' + (r.chg1h >= 0 ? 'up' : 'dn') + '">' + fmtPct(r.chg1h) + '</b> · 24h range ' + r.range.toFixed(1) + '%';
    }, 'No fast movers right now.');
    var upd = document.getElementById('volatileUpdated');
    if (upd) upd.textContent = 'Updated ' + new Date(lastFetch).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' }) + ' IST · refreshes every 30s';
  });
}

function injectSection() {
  var search = document.getElementById('intradayPanel') || document.querySelector('.searchpanel');
  if (!search || document.getElementById('volatilePanel')) return;
  var sec = document.createElement('section');
  sec.className = 'panel volatilepanel'; sec.id = 'volatilePanel';
  sec.innerHTML = '<div class="volhead"><h2>🔥 Volatile &amp; Fast Movers — live</h2>' +
    '<span id="volatileUpdated" class="muted small">Loading live Binance data…</span></div>' +
    '<h3 class="volrowhead">⚡ Fast Movers <small>1h momentum</small></h3>' +
    '<div id="fastList" class="vollist fastlist"><span class="muted small">Loading…</span></div>' +
    '<h3 class="volrowhead">🔥 Volatile <small>24h range</small></h3>' +
    '<div id="volatileList" class="vollist"><span class="muted small">Loading…</span></div>' +
    '<p class="muted small volwarn">⚠️ High volatility = high risk. Big moves can reverse in minutes. Verdict is a momentum read only — not financial advice, no guarantee. Tap a coin to load it, check the AI verdict and exit plan before any position.</p>';
  search.parentNode.insertBefore(sec, search.nextSibling);
}

/* ---- Live price + % change inside search suggestions ---- */
function decorateSuggest() {
  var box = document.getElementById('suggestBox');
  if (!box || box.hidden) return;
  var btns = box.querySelectorAll('button');
  var need = false;
  Array.prototype.forEach.call(btns, function (b) {
    if (b.querySelector('.sugprice')) return;
    var right = b.querySelector('small:last-child');
    var sym = right ? right.textContent.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]+USDT$/.test(sym)) {
      var label = b.querySelector('b');
      var base = label ? label.textContent.replace(/[^A-Za-z0-9]/g, '').toUpperCase() : '';
      if (base && tickers[base + 'USDT']) sym = base + 'USDT'; else return;
    }
    var t = tickers[sym];
    if (!t) { if (!attemptedSuggest[sym]) need = true; return; }
    var chg = +t.priceChangePercent;
    var span = document.createElement('span');
    span.className = 'sugprice';
    span.innerHTML = fmtPrice(t.lastPrice) + ' <b class="' + (chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(chg) + '</b>';
    if (right) right.parentNode.insertBefore(span, right);
    else b.appendChild(span);
  });
  if (need && Date.now() - lastFetch >= 20000) { Array.prototype.forEach.call(btns, function(b){ var r=b.querySelector('small:last-child'); if(r) attemptedSuggest[r.textContent.trim().toUpperCase()]=1; }); fetchTickers(true).then(decorateSuggest).catch(function () {}); }
}

function init() {
  injectSection();
  fetchTickers(true).then(function () { renderVolatile(); decorateSuggest(); })
    .catch(function () {
      ['volatileList','fastList'].forEach(function(id){ var box = document.getElementById(id);
        if (box) box.innerHTML = '<span class="muted small">Live list unavailable right now — check connection and refresh.</span>'; });
    });
  setInterval(function () {
    if (document.hidden) return;
    fetchTickers(true).then(function () { renderVolatile(); decorateSuggest(); }).catch(function () {});
  }, 30000);
  var box = document.getElementById('suggestBox');
  if (box && window.MutationObserver) {
    new MutationObserver(function () { decorateSuggest(); }).observe(box, { childList: true });
  }
  var inp = document.getElementById('searchInput');
  if (inp) inp.addEventListener('input', function () { fetchTickers(false).then(decorateSuggest).catch(function () {}); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
