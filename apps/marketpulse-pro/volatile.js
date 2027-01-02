/* MarketPulse — live prices in crypto search suggestions only.
   (The Volatile & Fast Movers section was removed at the user's request;
   this file now only decorates search suggestions with live price + 24h %.)
   Live data: Binance public ticker/24hr, Bybit fallback. */
(function () {
'use strict';
var tickers = {}, lastFetch = 0, fetching = null, attemptedSuggest = {};
function fetchT(url, ms) { var c = new AbortController(); var t = setTimeout(function(){c.abort();}, ms||8000); return fetch(url,{signal:c.signal}).then(function(r){clearTimeout(t);return r;},function(e){clearTimeout(t);throw e;}); }

function fmtPrice(v) {
  v = +v; if (!isFinite(v)) return '—';
  if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (v >= 1) return '$' + v.toFixed(2);
  if (v >= 0.01) return '$' + v.toFixed(4);
  return '$' + Number(v.toPrecision(4)).toString();
}
function fmtPct(v) { v = +v; if (!isFinite(v)) return '—'; return (v >= 0 ? '+' : '') + v.toFixed(2) + '%'; }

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
            return { symbol: t.symbol, lastPrice: t.lastPrice,
              priceChangePercent: (+t.price24hPcnt * 100) };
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
  /* Remove any leftover section from a cached older page/script. */
  var old = document.getElementById('volatilePanel');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  fetchTickers(true).then(decorateSuggest).catch(function () {});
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
