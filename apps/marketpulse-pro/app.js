/* ============================================================
   MarketPulse Pro — Stock & Crypto Analyzer (single-page app)
   Data: Binance public API (crypto) · Yahoo Finance chart API
   via CORS-proxy fallbacks (stocks) · Alternative.me (F&G)
   All indicators / patterns / backtest are computed locally.
   ============================================================ */
(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function mean(a) { if (!a.length) return null; var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
function std(a) { if (a.length < 2) return 0; var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return Math.sqrt(s / a.length); }
function last(a) { return a && a.length ? a[a.length - 1] : null; }
function prev(a, n) { return a && a.length > n ? a[a.length - 1 - n] : null; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function storage(k, def) { try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

/* ---------- formatting ---------- */
function fmtPriceInr(v, cur) { return esc(fmtPrice(v, cur)) + inrTag(v, cur); }
/* Plain-text version (no HTML tags) for panels that escape their strings, e.g. Suggestions. */
function fmtPriceTxt(v, cur) { return fmtPrice(v, cur) + inrText(v, cur); }
function inrText(price, cur) {
  if (!S.usdInr || cur !== '$' || !isFinite(price)) return '';
  return ' (≈ ₹' + (price * S.usdInr).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ')';
}
function fmtPrice(v, cur) {
  if (v == null || isNaN(v)) return '—';
  if (S.mode === 'mcom' && !cur && MCX_CONVERSION[S.symbol]) cur = '₹'; // MCX section quotes in INR
  var a = Math.abs(v), s;
  if (a >= 1000) s = Number(v).toLocaleString(cur === '₹' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  else if (a >= 1) s = v.toFixed(2);
  else if (a >= 0.01) s = v.toFixed(4);
  else s = Number(v.toPrecision(4)).toString();
  return (cur || '') + s;
}
function inrTag(price, cur) {
  if (!S.usdInr || cur !== '$' || !isFinite(price)) return '';
  var inr = price * S.usdInr;
  var s = inr >= 1000 ? inr.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : inr >= 1 ? inr.toFixed(2) : inr.toFixed(4);
  return ' <small class="inr-note" title="USD → INR at live rate">≈ ₹' + s + '</small>';
}
function fmtNum(v) {
  if (v == null || isNaN(v)) return '—';
  var a = Math.abs(v);
  if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e3) return (v / 1e3).toFixed(1) + 'K';
  return String(Math.round(v * 100) / 100);
}
function fmtPct(v, signed) { if (v == null || isNaN(v)) return '—'; return (signed && v > 0 ? '+' : '') + v.toFixed(2) + '%'; }
function exchangeTz() {
  // Indian instruments must always read in IST, whatever the viewer's timezone,
  // otherwise candle labels look offset by hours on foreign devices.
  try {
    if (typeof S !== 'undefined' && S && (S.mode === 'mcom' || /^\^(NSEI|NSEBANK|BSESN)$|\.(NS|BO)$/.test(S.symbol || ''))) return 'Asia/Kolkata';
    if (typeof S !== 'undefined' && S && S.mode === 'stock' && (/^\^(GSPC|IXIC|DJI)$/.test(S.symbol || '') || /^[A-Z]{1,5}$/.test(S.symbol || ''))) return 'America/New_York';
  } catch (e) {}
  return undefined;
}
function fmtTime(t, tf) {
  var d = new Date(t);
  if (!isFinite(d.getTime())) return '—';
  var tz = exchangeTz();
  if (tf === '1M' || tf === '1w') return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: tz });
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: tz });
}
function fmtHms(t) {
  var d = new Date(t);
  if (!isFinite(d.getTime())) return '—';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: exchangeTz() });
}
/* India time, always: header clock + last-tick stamp must read IST whatever
   the symbol/viewer timezone (crypto/US symbols previously showed viewer or
   New York time next to an "IST" label or with no label at all). */
function fmtIstHms(t) {
  var d = new Date(t == null ? Date.now() : t);
  if (!isFinite(d.getTime())) return '—';
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' });
}
function fmtSecDateTime(t) {
  var d = new Date(t);
  if (!isFinite(d.getTime())) return '—';
  // Same timezone as fmtHms (IST for Indian instruments) — mixing viewer tz
  // here with IST there produced nonsense windows like 10:30 → 10:30 on 1D.
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: exchangeTz() });
}
function fmtCandleWindow(openTime, closeTime) {
  // Daily/weekly/monthly candles are dates, not clock times.
  if (S.tf === '1d' || S.tf === '1w' || S.tf === '1M') {
    var f = function (t) { return new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: exchangeTz() }); };
    return f(openTime) + ' → ' + f(closeTime);
  }
  return fmtSecDateTime(openTime) + ' → ' + fmtHms(closeTime);
}
function fmtCountdown(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  if (ms <= 0) return '00:00';
  var total = Math.ceil(ms / 1000);
  var h = Math.floor(total / 3600);
  var m = Math.floor((total % 3600) / 60);
  var s = total % 60;
  function p(n) { return n < 10 ? '0' + n : String(n); }
  if (h >= 24) {
    var days = Math.floor(h / 24);
    return days + 'd ' + p(h % 24) + 'h ' + p(m) + 'm ' + p(s) + 's';
  }
  if (h > 0) return p(h) + ':' + p(m) + ':' + p(s);
  return p(m) + ':' + p(s);
}
function candleCloseTime(t, tf) {
  if (tf === '1M') {
    var d = new Date(t);
    if (!isFinite(d.getTime())) return t;
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.getTime();
  }
  var ms = tfMsFor(tf) || 60000;
  return t + ms;
}

/* ---------- universes for search / boards ---------- */
var CRYPTO_POPULAR = [
  ['BTCUSDT', 'Bitcoin'], ['ETHUSDT', 'Ethereum'], ['SOLUSDT', 'Solana'], ['BNBUSDT', 'BNB Chain'],
  ['XRPUSDT', 'Ripple XRP'], ['DOGEUSDT', 'Dogecoin'], ['ADAUSDT', 'Cardano'], ['AVAXUSDT', 'Avalanche'],
  ['LINKUSDT', 'Chainlink'], ['POLUSDT', 'Polygon'], ['DOTUSDT', 'Polkadot'], ['LTCUSDT', 'Litecoin'],
  ['TRXUSDT', 'Tron'], ['NEARUSDT', 'Near Protocol'], ['UNIUSDT', 'Uniswap'], ['ATOMUSDT', 'Cosmos'],
  ['FILUSDT', 'Filecoin'], ['ARBUSDT', 'Arbitrum'], ['OPUSDT', 'Optimism'], ['INJUSDT', 'Injective'],
  ['SUIUSDT', 'Sui'], ['PEPEUSDT', 'Pepe'], ['SHIBUSDT', 'Shiba Inu'], ['ETCUSDT', 'Ethereum Classic'],
  ['XLMUSDT', 'Stellar Lumens'], ['AAVEUSDT', 'Aave'], ['MKRUSDT', 'Maker'], ['RENDERUSDT', 'Render'],
  ['BCHUSDT', 'Bitcoin Cash'], ['HBARUSDT', 'Hedera Hashgraph'], ['VETUSDT', 'VeChain'], ['ALGOUSDT', 'Algorand'],
  ['SANDUSDT', 'The Sandbox'], ['MANAUSDT', 'Decentraland'], ['AXSUSDT', 'Axie Infinity'], ['CHZUSDT', 'Chiliz'],
  ['THETAUSDT', 'Theta Network'], ['XTZUSDT', 'Tezos'], ['EGLDUSDT', 'MultiversX Elrond'], ['FLOWUSDT', 'Flow'],
  ['ZECUSDT', 'Zcash'], ['DASHUSDT', 'Dash'], ['NEOUSDT', 'Neo'], ['IOTAUSDT', 'IOTA'],
  ['COMPUSDT', 'Compound'], ['SNXUSDT', 'Synthetix'], ['CRVUSDT', 'Curve DAO'], ['SUSHIUSDT', 'SushiSwap'],
  ['LDOUSDT', 'Lido DAO'], ['APEUSDT', 'ApeCoin'], ['SEIUSDT', 'Sei'], ['TIAUSDT', 'Celestia'],
  ['JUPUSDT', 'Jupiter'], ['WLDUSDT', 'Worldcoin'], ['PYTHUSDT', 'Pyth Network'], ['ONDOUSDT', 'Ondo Finance'],
  ['ICPUSDT', 'Internet Computer'], ['TONUSDT', 'Toncoin'], ['EOSUSDT', 'EOS'], ['GMTUSDT', 'Stepn GMT'],
  ['ENSUSDT', 'Ethereum Name Service'], ['1INCHUSDT', '1inch'], ['GALAUSDT', 'Gala'], ['IMXUSDT', 'Immutable'],
  ['STXUSDT', 'Stacks'], ['KAVAUSDT', 'Kava'], ['MINAUSDT', 'Mina Protocol'], ['WIFUSDT', 'dogwifhat']
];
var CRYPTO_ALIASES = {
  'bitcoin': 'BTC', 'btc': 'BTC', 'ethereum': 'ETH', 'eth': 'ETH', 'solana': 'SOL', 'sol': 'SOL',
  'ripple': 'XRP', 'xrp': 'XRP', 'bnb': 'BNB', 'binance coin': 'BNB', 'dogecoin': 'DOGE', 'doge': 'DOGE',
  'cardano': 'ADA', 'ada': 'ADA', 'avalanche': 'AVAX', 'avax': 'AVAX', 'chainlink': 'LINK', 'link': 'LINK',
  'polygon': 'POL', 'matic': 'POL', 'pol': 'POL', 'render': 'RENDER', 'polkadot': 'DOT', 'dot': 'DOT', 'litecoin': 'LTC', 'ltc': 'LTC',
  'tron': 'TRX', 'trx': 'TRX', 'near': 'NEAR', 'uniswap': 'UNI', 'uni': 'UNI', 'cosmos': 'ATOM', 'atom': 'ATOM',
  'stellar': 'XLM', 'xlm': 'XLM', 'filecoin': 'FIL', 'arbitrum': 'ARB', 'optimism': 'OP', 'shiba': 'SHIB',
  'pepe': 'PEPE', 'hedera': 'HBAR', 'vechain': 'VET', 'algorand': 'ALGO', 'sandbox': 'SAND',
  'decentraland': 'MANA', 'axie': 'AXS', 'tezos': 'XTZ', 'zcash': 'ZEC', 'dash': 'DASH', 'neo': 'NEO',
  'compound': 'COMP', 'curve': 'CRV', 'lido': 'LDO', 'apecoin': 'APE', 'celestia': 'TIA', 'worldcoin': 'WLD',
  'internet computer': 'ICP', 'toncoin': 'TON', 'ton': 'TON', 'gala': 'GALA', 'immutable': 'IMX', 'stacks': 'STX'
};
var STOCK_UNIVERSE = [
  // India — NSE (.NS) & indices
  ['RELIANCE.NS', 'Reliance Industries', 'NSE'], ['TCS.NS', 'Tata Consultancy Svcs', 'NSE'],
  ['HDFCBANK.NS', 'HDFC Bank', 'NSE'], ['INFY.NS', 'Infosys', 'NSE'], ['SBIN.NS', 'State Bank of India', 'NSE'],
  ['ICICIBANK.NS', 'ICICI Bank', 'NSE'], ['HINDUNILVR.NS', 'Hindustan Unilever', 'NSE'],
  ['ITC.NS', 'ITC Ltd', 'NSE'], ['BAJFINANCE.NS', 'Bajaj Finance', 'NSE'], ['KOTAKBANK.NS', 'Kotak Mahindra', 'NSE'],
  ['AXISBANK.NS', 'Axis Bank', 'NSE'], ['LT.NS', 'Larsen & Toubro', 'NSE'], ['SUNPHARMA.NS', 'Sun Pharma', 'NSE'],
  ['TITAN.NS', 'Titan Company', 'NSE'], ['ADANIENT.NS', 'Adani Enterprises', 'NSE'],
  ['ETERNAL.NS', 'Eternal (Zomato)', 'NSE'],
  ['TMPV.NS', 'Tata Motors Passenger Vehicles', 'NSE'], ['TMCV.NS', 'Tata Motors (Commercial Vehicles)', 'NSE'], ['NTPC.NS', 'NTPC', 'NSE'], ['ONGC.NS', 'Oil & Natural Gas', 'NSE'],
  ['BHARTIARTL.NS', 'Bharti Airtel', 'NSE'], ['HCLTECH.NS', 'HCL Technologies', 'NSE'],
  ['^NSEI', 'Nifty 50 Index', 'NSE'], ['^NSEBANK', 'Nifty Bank Index', 'NSE'], ['^BSESN', 'BSE Sensex', 'BSE'],
  ['NIFTY_FIN_SERVICE.NS', 'Nifty Financial Services (Fin Nifty)', 'NSE'], ['NIFTY_MIDCAP_100.NS', 'Nifty Midcap 100', 'NSE'],
  ['^CNX100', 'Nifty 100 Index', 'NSE'], ['^CNXSC', 'Nifty Smallcap 100', 'NSE'], ['^INDIAVIX', 'India VIX', 'NSE'],
  // US large caps
  ['AAPL', 'Apple Inc', 'NASDAQ'], ['MSFT', 'Microsoft', 'NASDAQ'], ['NVDA', 'NVIDIA', 'NASDAQ'],
  ['AMZN', 'Amazon', 'NASDAQ'], ['GOOGL', 'Alphabet (Google)', 'NASDAQ'], ['META', 'Meta Platforms', 'NASDAQ'],
  ['TSLA', 'Tesla', 'NASDAQ'], ['AMD', 'Advanced Micro Devices', 'NASDAQ'], ['NFLX', 'Netflix', 'NASDAQ'],
  ['JPM', 'JPMorgan Chase', 'NYSE'], ['BAC', 'Bank of America', 'NYSE'], ['WMT', 'Walmart', 'NYSE'],
  ['V', 'Visa', 'NYSE'], ['MA', 'Mastercard', 'NYSE'], ['XOM', 'Exxon Mobil', 'NYSE'],
  ['PFE', 'Pfizer', 'NYSE'], ['INTC', 'Intel', 'NASDAQ'], ['CRM', 'Salesforce', 'NYSE'],
  ['COIN', 'Coinbase', 'NASDAQ'], ['PLTR', 'Palantir', 'NASDAQ'], ['^GSPC', 'S&P 500 Index', ''], ['^IXIC', 'Nasdaq Composite', ''], ['^DJI', 'Dow Jones Industrial', '']
];
var BOARD_STOCKS = ['^NSEI', '^NSEBANK', '^BSESN', 'NIFTY_FIN_SERVICE.NS', 'NIFTY_MIDCAP_100.NS', 'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'SBIN.NS', 'AAPL', 'MSFT', 'NVDA', 'TSLA', '^GSPC'];
/* tickers that were renamed/delisted on data providers — map old -> current */
var RENAMED_TICKERS = {
  'ZOMATO': 'ETERNAL.NS', 'ZOMATO.NS': 'ETERNAL.NS', 'ZOMATO.BO': 'ETERNAL.NS',
  'HDFC.NS': 'HDFCBANK.NS', 'HDFC.BO': 'HDFCBANK.NS',
  'TATAMOTORS': 'TMPV.NS', 'TATAMOTORS.NS': 'TMPV.NS', 'TATAMOTORS.BO': 'TMPV.NS',
  'FB': 'META'
};

/* ---------- MCX non-agricultural commodities (Yahoo futures symbols) ----------
   Exactly the non-agri products MCX India actually trades: bullion (Gold,
   Silver), energy (Crude Oil, Natural Gas) and base metals (Copper, Zinc,
   Aluminium). Lead exists on MCX but has no Yahoo feed, so it is omitted.
   MCX has no Platinum/Palladium contract, so those are not listed here. */
var MCX_UNIVERSE = [
  ['GC=F', 'Gold', 'MCX'], ['SI=F', 'Silver', 'MCX'],
  ['CL=F', 'Crude Oil', 'MCX'],
  ['NG=F', 'Natural Gas', 'MCX'], ['HG=F', 'Copper', 'MCX'],
  ['ZNC=F', 'Zinc', 'MCX'], ['ALI=F', 'Aluminium', 'MCX']
];
var MCX_MINI = [['GC=F','Gold Mini'],['GC=F','Gold Petal'],['SI=F','Silver Mini'],['SI=F','Silver Micro'],['CL=F','Crude Oil Mini'],['NG=F','Natural Gas Mini']];
var MCX_ALIASES = {
  'GOLD': 'GC=F', 'GOLDMINI': 'GC=F', 'XAU': 'GC=F',
  'SILVER': 'SI=F', 'SILVERMINI': 'SI=F', 'XAG': 'SI=F',
  'CRUDEMINI': 'CL=F', 'CRUDEOILMINI': 'CL=F', 'SILVERMICRO': 'SI=F', 'GOLDPETAL': 'GC=F', 'NATURALGASMINI': 'NG=F', 'NATGASMINI': 'NG=F',
  'CRUDE': 'CL=F', 'CRUDEOIL': 'CL=F', 'CRUDE OIL': 'CL=F', 'WTI': 'CL=F', 'OIL': 'CL=F',
  'BRENT': 'CL=F', // MCX has a single crude contract (WTI-linked); Brent search lands there
  'NATURALGAS': 'NG=F', 'NATURAL GAS': 'NG=F', 'NATGAS': 'NG=F', 'GAS': 'NG=F',
  'COPPER': 'HG=F', 'ZINC': 'ZNC=F',
  'ALUMINIUM': 'ALI=F', 'ALUMINUM': 'ALI=F'
};
function mcomName(symbol) {
  var hit = MCX_UNIVERSE.filter(function (x) { return x[0] === symbol; })[0];
  return hit ? hit[1] : symbol;
}
function mcomNorm(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function mcomMatches(q) {
  var qn = mcomNorm(q);
  var scored = {};
  if (!qn) return [];
  function consider(sym, via, text) {
    var tn = mcomNorm(text);
    if (!tn) return;
    var sc = -1;
    if (tn === qn) sc = 0;
    else if (tn.indexOf(qn) === 0) sc = 1;
    else if (qn.length >= 3 && tn.indexOf(qn) > 0) sc = 2;
    if (sc < 0) return;
    var cur = scored[sym];
    if (!cur || sc < cur.score || (sc === cur.score && via === 'alias' && cur.via !== 'alias')) {
      scored[sym] = { s: sym, score: sc, via: via, label: text };
    }
  }
  MCX_UNIVERSE.forEach(function (x) {
    consider(x[0], 'symbol', x[0]);
    consider(x[0], 'name', x[1]);
  });
  Object.keys(MCX_ALIASES).forEach(function (a) { consider(MCX_ALIASES[a], 'alias', a); });
  var order = MCX_UNIVERSE.map(function (x) { return x[0]; });
  return Object.keys(scored).map(function (k) { return scored[k]; }).sort(function (a, b) {
    return (a.score - b.score) || (order.indexOf(a.s) - order.indexOf(b.s));
  });
}
function mcomSuggestItems(q) {
  var raw = String(q || '').trim();
  if (!raw) {
    return MCX_UNIVERSE.map(function (x) {
      return { label: x[1], sub: 'MCX commodity', right: x[0], mode: 'mcom', symbol: x[0] };
    });
  }
  var qn2 = mcomNorm(raw);
  var mini = MCX_MINI.filter(function (x) { var n = mcomNorm(x[1]); return n.indexOf(qn2) >= 0 || qn2.indexOf('MINI') >= 0 && n.indexOf(qn2.replace('MINI','')) === 0; })
    .map(function (x) { return { label: x[1], sub: 'MCX mini contract · same live price as ' + mcomName(x[0]), right: x[0], mode: 'mcom', symbol: x[0] }; });
  var matches = mcomMatches(raw);
  if (matches.length || mini.length) {
    return mini.concat(matches.slice(0, 8).map(function (m) {
      var sub = m.via === 'alias' ? 'MCX · matches “' + m.label + '”' : m.via === 'name' ? 'MCX commodity' : 'MCX symbol';
      return { label: mcomName(m.s), sub: sub, right: m.s, mode: 'mcom', symbol: m.s };
    })).slice(0, 10);
  }
  var qn = mcomNorm(raw);
  return MCX_UNIVERSE.map(function (x) {
    return { s: x[0], d: Math.min(levenshtein(qn, mcomNorm(x[0])), levenshtein(qn, mcomNorm(x[1]))) };
  }).sort(function (a, b) { return a.d - b.d; }).slice(0, 4).map(function (m) {
    return { label: mcomName(m.s), sub: 'Closest MCX match', right: m.s, mode: 'mcom', symbol: m.s };
  });
}
function mcxCrossItems(q) {
  if (mcomNorm(q).length < 2) return [];
  var qn3 = mcomNorm(q);
  var mini = MCX_MINI.filter(function (x) { return mcomNorm(x[1]).indexOf(qn3) >= 0; })
    .map(function (x) { return { label: x[1] + ' · MCX', sub: 'MCX mini contract · same live price as ' + mcomName(x[0]), right: x[0], mode: 'mcom', symbol: x[0] }; });
  return mini.concat(mcomMatches(q).slice(0, 3).map(function (m) {
    return {
      label: mcomName(m.s) + ' · MCX',
      sub: 'MCX commodity' + (m.via === 'alias' ? ' · “' + m.label + '”' : ''),
      right: m.s, mode: 'mcom', symbol: m.s
    };
  })).slice(0, 5);
}
function mcomSuggestions(q) {
  if (!mcomNorm(q)) return MCX_UNIVERSE.map(function (x) { return x[0]; });
  var out = mcomMatches(q).map(function (m) { return m.s; });
  if (!out.length) {
    var qn = mcomNorm(q);
    MCX_UNIVERSE.map(function (x) {
      return { s: x[0], d: Math.min(levenshtein(qn, mcomNorm(x[0])), levenshtein(qn, mcomNorm(x[1]))) };
    }).sort(function (a, b) { return a.d - b.d; }).slice(0, 4).forEach(function (x) { out.push(x.s); });
  }
  return out.slice(0, 8);
}
/* MCX prices = intl USD quote x conv[0] x live USD/INR.
   conv[0] = (intl unit -> MCX unit) x India premium, calibrated against live
   MCX quotes on 24 Dec 2026 (Moneycontrol/indmoney):
     GOLD      $3648.1/oz  vs MCX 1,25,750/10g  -> premium x1.155
     SILVER    $42.82/oz   vs MCX 1,50,407/kg    -> premium x1.177
     CRUDE     $81.01/bbl  vs MCX 7,542/bbl      -> x1.003 (MCX tracks WTI)
     NAT GAS   $3.118/mmBtu vs MCX 290.50/mmBtu  -> x1.003
     COPPER    $5.5165/lb  vs MCX 1,153.70/kg    -> x1.022
     ZINC      $4050/t     vs MCX 423/kg         -> x1.125
     ALUMINIUM $2636/t     vs MCX 290.65/kg      -> x1.187
   The premium is the structural India import/duty premium, held constant;
   INR moves are picked up live through mcomRate(). */
var MCX_CONVERSION = {
  'GC=F': [0.3712039, '₹/10g'],
  'SI=F': [37.8261993, '₹/kg'],
  'CL=F': [1.0025804, '₹/bbl'],
  'NG=F': [1.003316, '₹/mmBtu'],
  'HG=F': [2.252167, '₹/kg'],
  'ZNC=F': [0.0011248, '₹/kg'],
  'ALI=F': [0.0011874, '₹/kg']
};
function mcomRate() {
  if (!S.usdInr) loadUsdInr(); // fetch the live rate; next 10s refresh re-applies it
  return S.usdInr || 100;
}
function mcomInr(symbol, usd) {
  var conv = MCX_CONVERSION[symbol];
  if (!conv || usd == null || !isFinite(usd)) return usd;
  return usd * conv[0] * mcomRate();
}
/* rewrite a stockData() payload (intl USD) into MCX INR units — applied inside
   loadCandles so chart, indicators, levels, alerts and backtests all run in ₹ */
function applyMcomUnits(d, symbol) {
  var conv = MCX_CONVERSION[symbol];
  if (!conv || !d || !d.candles) return d;
  var f = conv[0] * mcomRate();
  d.candles = d.candles.map(function (c) {
    return { t: c.t, o: c.o * f, h: c.h * f, l: c.l * f, c: c.c * f, v: c.v };
  });
  var m = d.meta || (d.meta = {});
  m.intlUsd = m.price != null ? m.price : null; // original $ quote, shown as reference
  ['price', 'prevClose', 'high52', 'low52'].forEach(function (k) { if (m[k] != null) m[k] = m[k] * f; });
  m.currency = '₹';
  m.mcxUnit = conv[1];
  m.exchange = m.exchange ? 'MCX · ' + m.exchange : 'MCX India';
  return d;
}
/* TradingView is the feed Moneycontrol and other Indian sites quote MCX from,
   so the MCX section pulls the live tick straight from TradingView's public
   scanner (MCX India, INR, continuous front contract "<NAME>1!"). */
var MCX_TV = {
  'GC=F': 'MCX:GOLD1!',
  'SI=F': 'MCX:SILVER1!',
  'CL=F': 'MCX:CRUDEOIL1!',
  'NG=F': 'MCX:NATURALGAS1!',
  'HG=F': 'MCX:COPPER1!',
  'ZNC=F': 'MCX:ZINC1!',
  'ALI=F': 'MCX:ALUMINIUM1!'
};
function fetchMcomQuote(symbol) {
  var tv = MCX_TV[symbol];
  if (!tv) return Promise.resolve(null);
  var fields = 'close,change,high,low,volume,update_mode';
  var sameOrigin = '/api/tv?symbol=' + encodeURIComponent(tv) + '&fields=' + encodeURIComponent(fields);
  var direct = 'https://scanner.tradingview.com/symbol?symbol=' + encodeURIComponent(tv) + '&fields=' + encodeURIComponent(fields);
  var parse = function (j) { if (!j || j.close == null || !isFinite(+j.close)) return null; j.delayed = /delayed/i.test(String(j.update_mode || '')); return j; };
  // Race relay vs direct: sequential fallback could take 5s on a 1s cadence.
  var attempt = function (u) {
    return function () { return fetchJSON(u, 2500).then(parse).then(function (v) { if (!v) throw new Error('empty'); return v; }); };
  };
  return raceFirst([attempt(sameOrigin), attempt(direct)]).catch(function () { return null; });
}
/* Re-anchor the FX-converted payload onto the live TradingView MCX tick so the
   chart, header price and change % match MCX/Moneycontrol exactly. History
   shape comes from the candle feed; only the scale factor shifts. */
function anchorMcomToTv(d, tv) {
  if (!tv || !d || !d.candles || !d.candles.length) return d;
  var m = d.meta || (d.meta = {});
  if (m.price == null || !isFinite(m.price) || m.price <= 0 || !isFinite(tv.close) || tv.close <= 0) return d;
  var ratio = tv.close / m.price;
  // Sanity band: a wrong-contract/unit-mismatched quote must never rescale
  // history, triggers and stops. Normal FX anchor drift is a few percent.
  if (ratio < 0.8 || ratio > 1.25) return d;
  if (Math.abs(ratio - 1) > 1e-6) {
    d.candles = d.candles.map(function (c) {
      return { t: c.t, o: c.o * ratio, h: c.h * ratio, l: c.l * ratio, c: c.c * ratio, v: c.v };
    });
    ['prevClose', 'high52', 'low52'].forEach(function (k) { if (m[k] != null) m[k] = m[k] * ratio; });
  }
  m.price = tv.close;
  if (tv.change != null && isFinite(tv.change)) m.prevClose = tv.close / (1 + tv.change / 100);
  if (tv.high != null && isFinite(tv.high)) m.tvHigh = tv.high;
  if (tv.low != null && isFinite(tv.low)) m.tvLow = tv.low;
  if (tv.change != null && isFinite(tv.change)) m.tvChange = tv.change;
  m.src = 'TradingView MCX';
  return d;
}

/* ---------- state ---------- */
var S = {
  mode: 'crypto', symbol: 'BTCUSDT', name: 'Bitcoin', tf: '1d',
  candles: [], meta: {}, ind: {}, scores: null, patterns: [],
  paused: false, pollTimer: null, exchangeSymbols: null, ai: null,
  chartType: 'candle', viewCount: -1, viewEnd: -1, // -1 = full session view hoverIdx: -1,
  compare: [], boardMode: 'gainers', allTickers: null, _loadId: 0, _stockCands: [], _exchPromise: null,
  chances: null, suggestions: null, newsSentiment: null,
  aiMemory: null, _aiMemoryKey: null, _aiMemoryState: null,
  optionsEod: null, _optionsKey: null, _optionsReqKey: null,
  _aiMemReqKey: null, _aiMemPromise: null, _aiSyncSig: null, _aiSyncTimer: null, _aiSyncNextAt: 0,
  _riskManual: false, _rkCurManual: false, _planManual: false, _loading: false,
  dailyContext: null, _dailyLoading: null, levelData: null,
  pivotMethod: storage('mp_pivotMethod', 'classic'),
  watch: (function () { var v = storage('mp_watch2', []); return Array.isArray(v) ? v.filter(function (w) { return w && typeof w.symbol === 'string' && w.symbol && typeof w.mode === 'string'; }).map(function (w) { if (w.symbol === '^NIFTYBANK') w.symbol = '^NSEBANK'; return w; }) : []; })(),
  alerts: (function () { var v = storage('mp_alerts2', []); return Array.isArray(v) ? v.filter(function (a) { return a && a.symbol && isFinite(+a.price); }).map(function (a) { if (a.symbol === '^NIFTYBANK') a.symbol = '^NSEBANK'; return a; }) : []; })(),
  checklist: (function () { var v = storage('mp_checklist1', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; })(),
  simpleView: storage('mp_simpleView2', true), /* Simple first by default; new key so an old OFF does not hide it */
  settings: {
    brand: (function () { var v = storage('mp_brand', ''); return typeof v === 'string' && v ? v : 'MarketPulse'; })(),
    proxy: (function () { var v = storage('mp_proxy', ''); return (typeof v === 'string' && /^https:\/\//i.test(v)) ? v.slice(0, 300) : ''; })(),
    refresh: storage('mp_refresh4', 1),
    theme: storage('mp_theme', 'dark')
  }
};

/* ---------- indicators (pure) ---------- */
function smaSeries(vals, n) {
  var out = new Array(vals.length).fill(null), s = 0;
  for (var i = 0; i < vals.length; i++) { s += vals[i]; if (i >= n) s -= vals[i - n]; if (i >= n - 1) out[i] = s / n; }
  return out;
}
function emaSeries(vals, n) {
  var out = new Array(vals.length).fill(null), k = 2 / (n + 1), e = null;
  for (var i = 0; i < vals.length; i++) {
    if (i < n - 1) continue;
    if (e === null) { var seg = vals.slice(0, n), s = 0; for (var j = 0; j < n; j++) s += seg[j]; e = s / n; out[i] = e; }
    else { e = vals[i] * k + e * (1 - k); out[i] = e; }
  }
  // seed Wilder-style start: if first segment ended exactly at n-1 the above works;
  // for safety also fill from first valid index forward (done). 
  return out;
}
function rsiSeries(closes, n) {
  n = n || 14;
  var out = new Array(closes.length).fill(null);
  if (closes.length < n + 1) return out;
  var gain = 0, loss = 0, i;
  for (i = 1; i <= n; i++) { var d = closes[i] - closes[i - 1]; if (d > 0) gain += d; else loss -= d; }
  gain /= n; loss /= n;
  out[n] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (i = n + 1; i < closes.length; i++) {
    var ch = closes[i] - closes[i - 1];
    gain = (gain * (n - 1) + (ch > 0 ? ch : 0)) / n;
    loss = (loss * (n - 1) + (ch < 0 ? -ch : 0)) / n;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}
function macdSeries(closes, fast, slow, sig) {
  var f = emaSeries(closes, fast), s = emaSeries(closes, slow);
  var line = closes.map(function (_, i) { return (f[i] != null && s[i] != null) ? f[i] - s[i] : null; });
  var valid = []; for (var i = 0; i < line.length; i++) if (line[i] != null) valid.push(line[i]);
  var sigArr = new Array(line.length).fill(null);
  if (valid.length >= sig) {
    var se = emaSeries(valid, sig), vi = 0;
    for (var j = 0; j < line.length; j++) if (line[j] != null) { sigArr[j] = se[vi]; vi++; }
  }
  var hist = line.map(function (v, i) { return (v != null && sigArr[i] != null) ? v - sigArr[i] : null; });
  return { line: line, signal: sigArr, hist: hist };
}
function stochSeries(candles, n, smooth) {
  var kArr = new Array(candles.length).fill(null);
  for (var i = n - 1; i < candles.length; i++) {
    var hi = -Infinity, lo = Infinity;
    for (var j = i - n + 1; j <= i; j++) { hi = Math.max(hi, candles[j].h); lo = Math.min(lo, candles[j].l); }
    kArr[i] = hi === lo ? 50 : 100 * (candles[i].c - lo) / (hi - lo);
  }
  var dArr = new Array(candles.length).fill(null);
  for (var a = 0; a < candles.length; a++) {
    if (kArr[a] == null) continue;
    var seg = []; for (var b = Math.max(0, a - smooth + 1); b <= a; b++) if (kArr[b] != null) seg.push(kArr[b]);
    if (seg.length === smooth) dArr[a] = mean(seg);
  }
  return { k: kArr, d: dArr };
}
function bollingerSeries(closes, n, mult) {
  var mid = smaSeries(closes, n), up = new Array(closes.length).fill(null), lo = new Array(closes.length).fill(null), pctB = new Array(closes.length).fill(null), bw = new Array(closes.length).fill(null);
  for (var i = 0; i < closes.length; i++) {
    if (mid[i] == null) continue;
    var sd = std(closes.slice(i - n + 1, i + 1));
    up[i] = mid[i] + mult * sd; lo[i] = mid[i] - mult * sd;
    pctB[i] = (up[i] - lo[i]) === 0 ? 0.5 : (closes[i] - lo[i]) / (up[i] - lo[i]);
    bw[i] = mid[i] === 0 ? 0 : (up[i] - lo[i]) / mid[i] * 100;
  }
  return { mid: mid, up: up, lo: lo, pctB: pctB, width: bw };
}
function atrSeries(candles, n) {
  var out = new Array(candles.length).fill(null);
  if (candles.length < 2) return out;
  var trs = [];
  for (var i = 1; i < candles.length; i++) {
    var c = candles[i], pc = candles[i - 1].c;
    trs.push(Math.max(c.h - c.l, Math.abs(c.h - pc), Math.abs(c.l - pc)));
  }
  if (trs.length < n) return out;
  var a = mean(trs.slice(0, n)); out[n] = a;
  for (var j = n; j < trs.length; j++) { a = (a * (n - 1) + trs[j]) / n; out[j + 1] = a; }
  return out;
}
function vwapSeries(candles) {
  var out = new Array(candles.length).fill(null), pv = 0, vol = 0, day = null;
  for (var i = 0; i < candles.length; i++) {
    var c = candles[i], d = new Date(c.t); d.setHours(0, 0, 0, 0);
    if (d.getTime() !== day) { day = d.getTime(); pv = 0; vol = 0; }
    var tp = (c.h + c.l + c.c) / 3, v = c.v || 0;
    pv += tp * v; vol += v;
    out[i] = vol > 0 ? pv / vol : tp;
  }
  return out;
}
function obvSeries(candles) {
  var out = new Array(candles.length).fill(0), o = 0;
  for (var i = 1; i < candles.length; i++) {
    if (candles[i].c > candles[i - 1].c) o += candles[i].v || 0;
    else if (candles[i].c < candles[i - 1].c) o -= candles[i].v || 0;
    out[i] = o;
  }
  return out;
}
function adxSeries(candles, n) {
  var out = new Array(candles.length).fill(null);
  if (candles.length < n * 2) return out;
  var plusDM = [], minusDM = [], trs = [];
  for (var i = 1; i < candles.length; i++) {
    var c = candles[i], p = candles[i - 1];
    var up = c.h - p.h, dn = p.l - c.l;
    plusDM.push(up > dn && up > 0 ? up : 0);
    minusDM.push(dn > up && dn > 0 ? dn : 0);
    trs.push(Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c)));
  }
  function wilder(arr) {
    var o = new Array(arr.length).fill(null), s = mean(arr.slice(0, n)); o[n - 1] = s;
    for (var j = n; j < arr.length; j++) { s = (s * (n - 1) + arr[j]) / n; o[j] = s; }
    return o;
  }
  var sTR = wilder(trs), sP = wilder(plusDM), sM = wilder(minusDM), dx = new Array(trs.length).fill(null);
  for (var a = 0; a < trs.length; a++) {
    if (sTR[a] == null || sTR[a] === 0) continue;
    var pdi = 100 * sP[a] / sTR[a], mdi = 100 * sM[a] / sTR[a];
    dx[a] = (pdi + mdi) === 0 ? 0 : 100 * Math.abs(pdi - mdi) / (pdi + mdi);
  }
  var adxW = wilder(dx.filter(function (v) { return v != null; }));
  var vi = 0;
  for (var b = 0; b < dx.length; b++) { if (dx[b] != null) { out[b + 1] = adxW[vi]; vi++; } }
  // out index: candles index = trs index + 1
  return out;
}
function computeIndicators(candles) {
  var closes = candles.map(function (c) { return c.c; });
  var m = macdSeries(closes, 12, 26, 9);
  var st = stochSeries(candles, 14, 3);
  var bb = bollingerSeries(closes, 20, 2);
  return {
    closes: closes,
    sma20: smaSeries(closes, 20), sma50: smaSeries(closes, 50), sma200: smaSeries(closes, 200),
    ema20: emaSeries(closes, 20), ema9: emaSeries(closes, 9),
    rsi: rsiSeries(closes, 14), macd: m, stoch: st, bb: bb,
    atr: atrSeries(candles, 14), vwap: vwapSeries(candles),
    obv: obvSeries(candles), adx: adxSeries(candles, 14)
  };
}
/* ---------- candlestick patterns ---------- */
function candleParts(c) {
  var body = Math.abs(c.c - c.o), range = c.h - c.l;
  var upWick = c.h - Math.max(c.o, c.c), loWick = Math.min(c.o, c.c) - c.l;
  return { body: body, range: range, upWick: upWick, loWick: loWick, bull: c.c > c.o, bear: c.c < c.o };
}
function detectPatterns(candles, limit) {
  var found = [];
  var i, c, p, q, r;
  for (i = 1; i < candles.length; i++) {
    c = candles[i]; p = candleParts(c);
    var prev = candles[i - 1], pp = candleParts(prev);
    function add(name, dir, desc) { found.push({ idx: i, t: c.t, name: name, dir: dir, desc: desc }); }
    if (p.range > 0) {
      var bodyPct = p.body / p.range;
      if (bodyPct < 0.1 && p.upWick > p.body && p.loWick > p.body) add('Doji', 'neutral', 'Indecision — buyers & sellers balanced');
      else if (bodyPct < 0.15 && p.loWick > p.body * 2 && p.upWick < p.body * 0.6) add(p.bull ? 'Hammer' : 'Hammer (rejection)', 'bullish', 'Long lower wick after a dip — buyers rejecting lower prices');
      else if (bodyPct < 0.15 && p.upWick > p.body * 2 && p.loWick < p.body * 0.6) add('Shooting Star', 'bearish', 'Long upper wick — sellers rejecting higher prices');
      else if (bodyPct < 0.1 && p.loWick > p.body * 3 && p.upWick < p.body * 0.3) add('Dragonfly Doji', 'bullish', 'Strong lower-wick rejection at the low');
      else if (bodyPct < 0.1 && p.upWick > p.body * 3 && p.loWick < p.body * 0.3) add('Gravestone Doji', 'bearish', 'Strong upper-wick rejection at the high');
      if (bodyPct > 0.9 && (p.upWick + p.loWick) < p.body * 0.15) add(p.bull ? 'Bullish Marubozu' : 'Bearish Marubozu', p.bull ? 'bullish' : 'bearish', 'Full-body conviction candle, almost no wicks');
    }
    // engulfing
    if (p.bull && pp.bear && c.c >= prev.o && c.o <= prev.c) add('Bullish Engulfing', 'bullish', 'Green body swallows previous red body');
    if (p.bear && pp.bull && c.o >= prev.c && c.c <= prev.o) add('Bearish Engulfing', 'bearish', 'Red body swallows previous green body');
    // harami
    if (pp.range > 0 && p.body <= pp.body * 0.6 && p.bull && pp.bear) add('Bullish Harami', 'bullish', 'Small green body inside a big red body — momentum fading');
    if (pp.range > 0 && p.body <= pp.body * 0.6 && p.bear && pp.bull) add('Bearish Harami', 'bearish', 'Small red body inside a big green body — momentum fading');
    // piercing / dark cloud
    if (pp.bear && p.bull && c.o < prev.l && c.c > (prev.o + prev.c) / 2 && c.c < prev.o) add('Piercing Line', 'bullish', 'Green retraces over half the red body');
    if (pp.bull && p.bear && c.o > prev.h && c.c < (prev.o + prev.c) / 2 && c.c > prev.o) add('Dark Cloud Cover', 'bearish', 'Red retraces over half the green body');
    if (i >= 2) {
      q = candles[i - 2]; r = candles[i - 1];
      var pq = candleParts(q), pr = candleParts(r);
      if (pq.bear && pr.bull && p.bull && r.c < (q.o + q.c) / 2 && c.c > r.c) add('Morning Star', 'bullish', '3-candle bottom reversal pattern');
      if (pq.bull && pr.bear && p.bear && r.c > (q.o + q.c) / 2 && c.c < r.c) add('Evening Star', 'bearish', '3-candle top reversal pattern');
    }
    if (i >= 2) {
      var a = candles[i - 2], b = candles[i - 1];
      if (a.c < a.o && b.c < b.o && p.bear && c.c < b.c && b.c < a.c) add('Three Black Crows', 'bearish', 'Three long red bodies — sellers in control');
      if (a.c > a.o && b.c > b.o && p.bull && c.c > b.c && b.c > a.c) add('Three White Soldiers', 'bullish', 'Three long green bodies — buyers in control');
    }
  }
  found.reverse();
  return found.slice(0, limit || 14);
}

/* ---------- pivots & swing levels ---------- */
function pivots(prevCandle) {
  if (!prevCandle) return null;
  var p = (prevCandle.h + prevCandle.l + prevCandle.c) / 3;
  var rg = prevCandle.h - prevCandle.l;
  return { P: p, R1: 2 * p - prevCandle.l, S1: 2 * p - prevCandle.h, R2: p + rg, S2: p - rg, R3: prevCandle.h + 2 * (p - prevCandle.l), S3: prevCandle.l - 2 * (prevCandle.h - p) };
}
function swingLevels(candles, price) {
  var levels = [], w = 5, start = Math.max(w, candles.length - 220);
  var i, j;
  function isHigh(idx) { for (var k = idx - w; k <= idx + w; k++) if (candles[k].h > candles[idx].h) return false; return true; }
  function isLow(idx) { for (var k2 = idx - w; k2 <= idx + w; k2++) if (candles[k2].l < candles[idx].l) return false; return true; }
  for (i = start; i < candles.length - w; i++) {
    if (isHigh(i)) levels.push({ price: candles[i].h, type: 'resistance', t: candles[i].t });
    if (isLow(i)) levels.push({ price: candles[i].l, type: 'support', t: candles[i].t });
  }
  // cluster levels within 0.4%
  levels.sort(function (a, b) { return a.price - b.price; });
  var clustered = [];
  levels.forEach(function (lv) {
    var hit = null;
    for (var x = 0; x < clustered.length; x++) if (Math.abs(clustered[x].price - lv.price) / lv.price < 0.004 && clustered[x].type === lv.type) hit = clustered[x];
    if (hit) hit.touches++; else { lv.touches = 1; clustered.push(lv); }
  });
  var above = clustered.filter(function (l) { return l.price > price; }).sort(function (a, b) { return a.price - b.price; }).slice(0, 3);
  var below = clustered.filter(function (l) { return l.price < price; }).sort(function (a, b) { return b.price - a.price; }).slice(0, 3);
  return { above: above, below: below, all: clustered };
}

/* ---------- session-aware level tools (Nifty 50 / indices) ---------- */
var INDEX_ALIASES = {
  'NIFTY': '^NSEI', 'NIFTY50': '^NSEI', 'NIFTY 50': '^NSEI', 'NIFTY-50': '^NSEI', 'NSEI': '^NSEI', 'NIFTY50INDEX': '^NSEI',
  'DOW': '^DJI', 'DJIA': '^DJI', '^DJIA': '^DJI', 'SBI': 'SBIN.NS', 'M&M': 'M&M.NS', 'BAJAJ-AUTO': 'BAJAJ-AUTO.NS',
  'BANKNIFTY': '^NSEBANK', 'BANK NIFTY': '^NSEBANK', 'NIFTYBANK': '^NSEBANK', '^NIFTYBANK': '^NSEBANK', 'NSEBANK': '^NSEBANK', '^NSEBANK': '^NSEBANK', 'NIFTY BANK': '^NSEBANK', 'BANKNIFTY50': '^NSEBANK',
  'SENSEX': '^BSESN', 'BSE SENSEX': '^BSESN', 'BSE': '^BSESN', 'BSESN': '^BSESN', '^BSESN': '^BSESN',
  'FINNIFTY': 'NIFTY_FIN_SERVICE.NS', 'FIN NIFTY': 'NIFTY_FIN_SERVICE.NS', 'NIFTY FIN': 'NIFTY_FIN_SERVICE.NS',
  'NIFTY FINANCIAL SERVICES': 'NIFTY_FIN_SERVICE.NS', 'NIFTY FIN SERVICE': 'NIFTY_FIN_SERVICE.NS', 'CNXFINANCE': 'NIFTY_FIN_SERVICE.NS',
  'MIDCAP': 'NIFTY_MIDCAP_100.NS', 'MIDCAP 100': 'NIFTY_MIDCAP_100.NS', 'NIFTY MIDCAP': 'NIFTY_MIDCAP_100.NS', 'NIFTY MIDCAP 100': 'NIFTY_MIDCAP_100.NS',
  'NIFTY 100': '^CNX100', 'NIFTY100': '^CNX100', 'CNX100': '^CNX100',
  'SMALLCAP': '^CNXSC', 'SMALLCAP 100': '^CNXSC', 'NIFTY SMALLCAP 100': '^CNXSC', 'CNXSC': '^CNXSC',
  'INDIA VIX': '^INDIAVIX', 'INDIAVIX': '^INDIAVIX', 'VIX INDIA': '^INDIAVIX'
};
var INDEX_LABELS = { '^NSEI': 'NIFTY 50', '^NSEBANK': 'BANK NIFTY', '^BSESN': 'SENSEX', 'NIFTY_FIN_SERVICE.NS': 'FIN NIFTY', 'NIFTY_MIDCAP_100.NS': 'MIDCAP 100', '^CNX100': 'NIFTY 100', '^CNXSC': 'SMALLCAP 100', '^INDIAVIX': 'INDIA VIX' };
function isIndianSymbol(mode, symbol) {
  return mode === 'stock' && (/\.(NS|BO)$/i.test(symbol || '') || /^\^(NSEI|NSEBANK|BSESN|CNX100|CNXSC|INDIAVIX)$/.test(symbol || ''));
}
function istParts(ms) {
  var d = new Date((ms == null ? Date.now() : ms) + 19800000);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), wd: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
function istDayKey(ms) { var p = istParts(ms); return p.y * 10000 + p.mo * 100 + p.d; }
/* Full-session chart window: the WHOLE latest session, never a fixed candle
   count that cuts the open (1m Nifty session = 375 candles, old default view
   of 200 showed only ~3h20m) or mixes in previous days (5m/15m).
   Indian equity/index: latest IST day from 09:15 to the last candle
   (15:30 close, plus post-close prints if the source sends them).
   MCX: latest IST day. Crypto: last 24h. Other stocks: latest IST day of
   the last candle. Daily+ timeframes: all loaded history. */
function fullSessionView(candles, mode, symbol, tf) {
  var total = (candles || []).length;
  if (!total) return { start: 0, end: 0, count: 0 };
  if (tf === '1d' || tf === '1w' || tf === '1M') {
    return { start: 0, end: total, count: total, kind: 'history', firstT: candles[0].t, lastT: candles[total - 1].t };
  }
  if (mode === 'crypto') {
    var cutoff = candles[total - 1].t - 24 * 3600000, cs = total - 1;
    while (cs > 0 && candles[cs - 1].t >= cutoff) cs--;
    return { start: cs, end: total, count: total - cs, kind: 'crypto24h', firstT: candles[cs].t, lastT: candles[total - 1].t };
  }
  var lastKey = istDayKey(candles[total - 1].t), start = total - 1;
  while (start > 0 && istDayKey(candles[start - 1].t) === lastKey) start--;
  var indian = isIndianSymbol(mode, symbol);
  if (indian) {
    // Drop pre-open prints before 09:15 IST; keep everything from 09:15 on,
    // including post-close candles after 15:30 when present.
    while (start < total - 1 && istParts(candles[start].t).min < 555) start++;
  }
  var fp = istParts(candles[start].t), lp = istParts(candles[total - 1].t);
  return {
    start: start, end: total, count: total - start,
    kind: indian ? 'india' : (mode === 'mcom' ? 'mcx' : 'day'),
    dayKey: lastKey, firstMin: fp.min, lastMin: lp.min,
    firstT: candles[start].t, lastT: candles[total - 1].t,
    openMissing: indian && fp.min > 555,
    postClose: indian && lp.min >= 930
  };
}
function sessionPhase(t, mode) {
  if (mode === 'crypto') return 'utc' + Math.floor(new Date(t).getUTCHours() / 6);
  var min = istParts(t).min;
  if (mode === 'mcom') return min < 1020 ? 'mcx-morning' : 'mcx-evening';
  if (min >= 555 && min < 615) return 'open';
  if (min >= 615 && min < 870) return 'mid';
  if (min >= 870 && min <= 930) return 'close';
  return 'off';
}
function sessionCoverageText(v, tf) {
  if (!v || !v.count) return '';
  var hm = function (min) { var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };
  var day = new Date(v.firstT).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
  if (v.kind === 'india') {
    var s = 'Full session ' + day + ' · ' + hm(v.firstMin) + '–' + hm(v.lastMin) + ' IST · ' + v.count + ' candles · market 09:15–15:30';
    if (v.postClose) s += ' + post-close';
    if (v.openMissing) s += ' · ⚠ source data starts ' + hm(v.firstMin) + ', opening candles missing';
    return s;
  }
  if (v.kind === 'mcx') return 'Full MCX day ' + day + ' · ' + hm(v.firstMin) + '–' + hm(v.lastMin) + ' IST · ' + v.count + ' candles';
  if (v.kind === 'crypto24h') return 'Last 24 hours · ' + v.count + ' candles · ' + fmtIstHms(v.firstT) + ' → ' + fmtIstHms(v.lastT) + ' IST';
  if (v.kind === 'history') return 'All loaded history · ' + v.count + ' candles';
  return 'Full day ' + day + ' · ' + v.count + ' candles';
}
function istWeekKey(ms) {
  var p = istParts(ms), dow = p.wd === 0 ? 7 : p.wd;
  return istDayKey(ms - (dow - 1) * 86400000);
}
function istMonthKey(ms) { var p = istParts(ms); return p.y * 100 + p.mo; }
function aggregatePeriods(candles, kind) {
  var out = [], map = {};
  (candles || []).forEach(function (c) {
    var k = kind === 'week' ? istWeekKey(c.t) : istMonthKey(c.t);
    var b = map[k];
    if (!b) { b = { key: k, t: c.t, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v || 0 }; map[k] = b; out.push(b); }
    else { b.h = Math.max(b.h, c.h); b.l = Math.min(b.l, c.l); b.c = c.c; b.v += (c.v || 0); }
  });
  return out.sort(function (a, b) { return a.t - b.t; });
}
function previousDayFromDaily(daily, mode, symbol, tf) {
  if (!daily || !daily.length) return null;
  if (daily.length < 2) return daily[0];
  if (isIndianSymbol(mode, symbol)) {
    var now = istParts();
    var todayKey = now.y * 10000 + now.mo * 100 + now.d;
    var lastKey = istDayKey(daily[daily.length - 1].t);
    if (lastKey < todayKey) return daily[daily.length - 1];
    // today's daily candle is partial while the NSE session is still running (closes 15:30 IST)
    if (now.wd >= 1 && now.wd <= 5 && now.min < 15 * 60 + 30) return daily[daily.length - 2];
    return daily[daily.length - 1];
  }
  if (tf === '1d') return daily[daily.length - 2];
  var active = last(S.candles);
  if (active && ['1m', '5m', '15m', '1h', '4h'].indexOf(tf) >= 0 && istDayKey(active.t) === istDayKey(daily[daily.length - 1].t)) return daily[daily.length - 2];
  return daily[daily.length - 1];
}
function previousPeriodFromDaily(daily, kind) {
  if (!daily || daily.length < 3) return null;
  var bars = aggregatePeriods(daily, kind);
  if (!bars.length) return null;
  var lastBar = bars[bars.length - 1], prevBar = bars.length > 1 ? bars[bars.length - 2] : null;
  var now = istParts();
  if (kind === 'week') {
    if (lastBar.key < istWeekKey(Date.now())) return lastBar;
    if (now.wd === 0 || now.wd === 6) return lastBar; // Mon–Fri week already finished
    return prevBar;
  }
  if (lastBar.key < now.y * 100 + now.mo) return lastBar;
  return prevBar;
}
function cprPivots(c) {
  if (!c) return null;
  var p = (c.h + c.l + c.c) / 3, bc = (c.h + c.l) / 2, tc = 2 * p - bc;
  if (tc < bc) { var tmp = tc; tc = bc; bc = tmp; }
  var width = tc - bc, widthPct = p ? width / p * 100 : 0;
  var cls = widthPct <= 0.20 ? 'Narrow CPR — trending day likely' : widthPct <= 0.45 ? 'Medium CPR — balanced day' : 'Wide CPR — range-bound day likely';
  return { P: p, TC: tc, BC: bc, width: width, widthPct: widthPct, cls: cls };
}
function camarillaPivots(c) {
  if (!c) return null;
  var k = (c.h - c.l) * 1.1;
  return {
    R4: c.c + k / 2, R3: c.c + k / 4, R2: c.c + k / 6, R1: c.c + k / 12,
    S1: c.c - k / 12, S2: c.c - k / 6, S3: c.c - k / 4, S4: c.c - k / 2
  };
}
function fibPivots(c) {
  if (!c) return null;
  var p = (c.h + c.l + c.c) / 3, r = c.h - c.l;
  return { R3: p + r, R2: p + 0.618 * r, R1: p + 0.382 * r, P: p, S1: p - 0.382 * r, S2: p - 0.618 * r, S3: p - r };
}
function roundStep(price, symbol, mode) {
  if (symbol === '^NSEI') return 100;
  if (symbol === '^NSEBANK' || symbol === '^BSESN') return 500;
  if (mode === 'stock' && isIndianSymbol(mode, symbol)) return price >= 10000 ? 500 : price >= 2000 ? 100 : price >= 500 ? 50 : 10;
  var raw = (price || 100) * 0.005, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
  var f = raw / mag, n = f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10;
  return n * mag;
}
function roundNumberLevels(price, step) {
  var res = { above: [], below: [], step: step };
  if (!(step > 0) || !(price > 0)) return res;
  var dec = step >= 1 ? 0 : Math.min(8, Math.ceil(-Math.log10(step)));
  function norm(v) { return +Number(v).toFixed(dec); }
  var base = Math.floor(price / step) * step;
  for (var i = 0; i < 8; i++) {
    var up = norm(base + (i + 1) * step);
    if (up > price && res.above.indexOf(up) < 0) res.above.push(up);
    var dn = norm(base - i * step);
    if (dn > 0 && dn < price && res.below.indexOf(dn) < 0) res.below.push(dn);
    if (res.above.length >= 3 && res.below.length >= 3) break;
  }
  res.above = res.above.slice(0, 3); res.below = res.below.slice(0, 3);
  return res;
}
function buildConfluence(price, sources, tolPct) {
  var tol = Math.max((price || 0) * (tolPct || 0.0015), 1e-9);
  var list = (sources || []).filter(function (s) { return s && isFinite(s.price) && s.price > 0; })
    .slice().sort(function (a, b) { return a.price - b.price; });
  var clusters = [];
  list.forEach(function (s) {
    var hit = null;
    for (var i = clusters.length - 1; i >= 0; i--) if (Math.abs(s.price - clusters[i].avg) <= tol) { hit = clusters[i]; break; }
    if (!hit) clusters.push({ avg: s.price, sum: s.price, n: 1, labels: [s.label] });
    else { hit.sum += s.price; hit.n++; hit.avg = hit.sum / hit.n; if (hit.labels.indexOf(s.label) < 0) hit.labels.push(s.label); }
  });
  return clusters.map(function (c) {
    return { price: c.avg, labels: c.labels, count: c.labels.length, distPct: price ? (c.avg - price) / price * 100 : 0 };
  }).filter(function (c) { return c.count >= 2; });
}

/* ---------- scoring engine (transparent, rule-based) ---------- */
function verdict(score) {
  if (score >= 60) return 'Strong Buy bias';
  if (score >= 25) return 'Buy bias';
  if (score > -25) return 'Neutral';
  if (score > -60) return 'Sell bias';
  return 'Strong Sell bias';
}
function scoreAll(candles, ind, tf) {
  var n = candles.length;
  var close = last(ind.closes);
  var factors = []; // {horizon key, label, pts, detail}
  function F(h, label, pts, detail) { factors.push({ h: h, label: label, pts: pts, detail: detail }); }
  var rsi = last(ind.rsi), rsiPrev = prev(ind.rsi, 1);
  var macdLast = last(ind.macd.line), macdPrev = prev(ind.macd.line, 1), sigLast = last(ind.macd.signal), sigPrev = prev(ind.macd.signal, 1), histLast = last(ind.macd.hist);
  var s20 = last(ind.sma20), s50 = last(ind.sma50), s200 = last(ind.sma200);
  var stochK = last(ind.stoch.k), bbPct = last(ind.bb.pctB), adx = last(ind.adx);
  var atr = last(ind.atr);
  var vwap = last(ind.vwap);
  var isIntraday = ['1m', '5m', '15m', '1h', '4h'].indexOf(tf) >= 0;

  // --- trend vs moving averages ---
  if (s200 != null) F('long', 'Price vs SMA200', close > s200 ? 3 : -3, 'Price ' + fmtPrice(close) + (close > s200 ? ' above ' : ' below ') + 'SMA200 ' + fmtPrice(s200) + ' — ' + (close > s200 ? 'long-term uptrend' : 'long-term downtrend'));
  else if (s50 != null) F('long', 'Price vs SMA50', close > s50 ? 2 : -2, 'SMA200 not available on this timeframe; using SMA50 ' + fmtPrice(s50));
  if (s50 != null && s200 != null) F('long', 'SMA50 vs SMA200', s50 > s200 ? 3 : -3, s50 > s200 ? 'Golden-cross regime (50 above 200)' : 'Death-cross regime (50 below 200)');
  if (s20 != null) F('swing', 'Price vs SMA20', close > s20 ? (close > 1.08 * s20 ? 1 : 2) : (close < 0.92 * s20 ? -1 : -2), 'Price ' + (close > s20 ? 'above' : 'below') + ' SMA20 ' + fmtPrice(s20) + (close > s20 && close > 1.08 * s20 ? ' — extended, chase risk' : ''));
  if (s50 != null) F('swing', 'Price vs SMA50', close > s50 ? 2 : -2, 'Price ' + (close > s50 ? 'above' : 'below') + ' SMA50 ' + fmtPrice(s50));
  if (s20 != null && s50 != null) F('swing', 'Short trend (20 vs 50)', s20 > s50 ? 2 : -2, 'SMA20 ' + (s20 > s50 ? 'above' : 'below') + ' SMA50');

  // --- RSI (momentum + extremes) ---
  if (rsi != null) {
    var rpts = 0, rdetail = 'RSI(14) = ' + rsi.toFixed(1);
    if (rsi >= 70) { rpts = -1; rdetail += ' — overbought, pullback risk'; }
    else if (rsi >= 55) { rpts = 2; rdetail += ' — strong momentum'; }
    else if (rsi >= 45) { rpts = 1; rdetail += ' — mild positive momentum'; }
    else if (rsi <= 30) { rpts = 1; rdetail += ' — oversold, bounce possible (against trend, be careful)'; }
    else if (rsi <= 45) { rpts = -1; rdetail += ' — weak momentum'; }
    F('intra', 'RSI momentum', rpts, rdetail);
    F('swing', 'RSI momentum', rpts, rdetail);
    if (rsiPrev != null) {
      var rising = rsi > rsiPrev;
      F('intra', 'RSI direction', rising ? 1 : -1, 'RSI ' + (rising ? 'rising' : 'falling') + ' from ' + rsiPrev.toFixed(1));
    }
  }
  // --- MACD ---
  if (macdLast != null && sigLast != null) {
    var mpts = macdLast > sigLast ? 2 : -2;
    var cross = (macdPrev != null && sigPrev != null) ? ((macdPrev <= sigPrev && macdLast > sigLast) ? 'bullish cross just happened' : (macdPrev >= sigPrev && macdLast < sigLast) ? 'bearish cross just happened' : '') : '';
    F('intra', 'MACD position', mpts, 'MACD ' + (macdLast > sigLast ? 'above' : 'below') + ' signal' + (cross ? ' — ' + cross : ''));
    F('swing', 'MACD position', mpts, 'Histogram ' + (histLast >= 0 ? '+' : '') + histLast.toFixed(4) + ' (' + (histLast >= 0 ? 'expanding upside momentum' : 'downside momentum') + ')');
    if (cross) F('intra', 'MACD cross', macdLast > sigLast ? 2 : -2, cross);
  }
  // --- VWAP / intraday position ---
  if (isIntraday && vwap != null) {
    F('intra', 'Price vs VWAP', close > vwap ? 2 : -2, 'Session VWAP ' + fmtPrice(vwap) + ' — intraday ' + (close > vwap ? 'buyers in control' : 'sellers in control'));
  }
  // --- Stochastic ---
  if (stochK != null) {
    var spts = stochK > 80 ? -1 : stochK > 55 ? 1 : stochK < 20 ? 1 : stochK < 45 ? -1 : 0;
    if (spts !== 0) F('intra', 'Stochastic', spts, 'Stoch %K = ' + stochK.toFixed(1) + (stochK > 80 ? ' — overbought zone' : stochK < 20 ? ' — oversold zone, bounce watch' : ''));
  }
  // --- Bollinger %B ---
  if (bbPct != null) {
    var bpts = bbPct > 1 ? -1 : bbPct > 0.8 ? -1 : bbPct < 0 ? 1 : bbPct < 0.2 ? 1 : 0;
    if (bpts !== 0) F('swing', 'Bollinger position', bpts, '%B = ' + bbPct.toFixed(2) + (bbPct > 0.8 ? ' — riding the upper band (overextended?)' : bbPct < 0.2 ? ' — near lower band (made cheap?)' : ''));
  }
  // --- ADX trend strength doesn't give direction, it scales confidence ---
  var adxNote = adx != null ? ('ADX = ' + adx.toFixed(1) + (adx >= 25 ? ' — trend is strong, follow it' : adx >= 20 ? ' — trend developing' : ' — trend weak/choppy, prefer ranges')) : null;
  // --- volume confirmation ---
  if (n > 20) {
    var vols = candles.slice(n - 20, n).map(function (c) { return c.v || 0; });
    var avgV = mean(vols), lastC = candles[n - 1], lastV = lastC.c >= lastC.o ? (lastC.v || 0) : -(lastC.v || 0);
    if (avgV > 0) {
      var ratio = (lastC.v || 0) / avgV;
      if (ratio > 1.5) F('intra', 'Volume spike', lastC.c >= lastC.o ? 2 : -2, 'Last candle volume ' + ratio.toFixed(1) + '× 20-candle average, ' + (lastC.c >= lastC.o ? 'buying' : 'selling') + ' side');
      var obv = ind.obv, obvNow = last(obv), obv20 = n > 20 ? obv[n - 21] : null;
      if (obv20 != null) F('swing', 'OBV trend (20)', obvNow > obv20 ? 1 : -1, 'OBV ' + (obvNow > obv20 ? 'rising' : 'falling') + ' over 20 candles — ' + (obvNow > obv20 ? 'accumulation' : 'distribution'));
      if (ratio > 1.4) {
        var volUp = lastC.c >= lastC.o;
        var aboveS20 = s20 != null && close > s20;
        var belowS20 = s20 != null && close < s20;
        if ((volUp && aboveS20) || (!volUp && belowS20)) F('intra', 'Volume confirms direction', 1, 'Volume ' + ratio.toFixed(1) + '× average on a candle moving with the SMA20 trend');
        else if (ratio > 1.8) F('intra', 'Volume against direction', -1, 'Heavy volume (' + ratio.toFixed(1) + '× avg) but price fighting the SMA20 trend — possible exhaustion');
      }
    }
  }
  // --- recent patterns (last 30 candles, freshest bars weighted most) ---
  var offPat = Math.max(0, n - 30);
  var pats = detectPatterns(candles.slice(offPat), 10);
  pats.forEach(function (p) {
    var age = n - 1 - (p.idx + offPat);
    if (age > 2) return; // stale patterns must not keep driving the current score
    var w = age === 0 ? 1 : age === 1 ? 0.5 : 0.25;
    var ageLab = age ? ' (' + age + ' bar' + (age > 1 ? 's' : '') + ' ago)' : '';
    var ip = +(2 * w).toFixed(2), sp = +(1 * w).toFixed(2);
    if (p.dir === 'bullish') { F('intra', 'Pattern: ' + p.name + ageLab, ip, p.desc); F('swing', 'Pattern: ' + p.name + ageLab, sp, p.desc); }
    else if (p.dir === 'bearish') { F('intra', 'Pattern: ' + p.name + ageLab, -ip, p.desc); F('swing', 'Pattern: ' + p.name + ageLab, -sp, p.desc); }
  });
  // --- distance from recent high (chase risk / drawdown) ---
  if (n > 30) {
    var recent = candles.slice(n - 30);
    var hi = Math.max.apply(null, recent.map(function (c) { return c.h; }));
    var fromHigh = (close - hi) / hi * 100;
    if (fromHigh < -12) F('long', 'Drawdown from 30-candle high', -1, 'Price is ' + Math.abs(fromHigh).toFixed(1) + '% below the recent high — deep pullback, check fundamentals/news');
    else if (fromHigh > -1.5) F('swing', 'At recent highs', 1, 'Price is within ' + Math.abs(fromHigh).toFixed(1) + '% of the 30-candle high — breakout zone (also chase risk)');
  }

  // --- confluence: trend + momentum aligned (stronger, cleaner signals) ---
  var aligned = rsi != null && rsi >= 55 && macdLast != null && sigLast != null && macdLast > sigLast && s20 != null && close > s20;
  var opposed = rsi != null && rsi <= 45 && macdLast != null && sigLast != null && macdLast < sigLast && s20 != null && close < s20;
  if (aligned) {
    F('intra', 'Confluence: bullish alignment', 1, 'Price above SMA20, RSI > 55 and MACD above signal — trend and momentum agree');
    F('swing', 'Confluence: bullish alignment', 1, 'Price above SMA20 with bullish RSI/MACD alignment');
  }
  if (opposed) {
    F('intra', 'Confluence: bearish alignment', -1, 'Price below SMA20, RSI < 45 and MACD below signal — trend and momentum agree to the downside');
    F('swing', 'Confluence: bearish alignment', -1, 'Price below SMA20 with bearish RSI/MACD alignment');
  }

  function horizon(key, maxPts) {
    var list = factors.filter(function (f) { return f.h === key; });
    var raw = list.reduce(function (s, f) { return s + f.pts; }, 0);
    var score = maxPts ? clamp(Math.round(raw / maxPts * 100), -100, 100) : 0;
    return { score: score, raw: raw, factors: list };
  }
  var intra = horizon('intra', 11), swing = horizon('swing', 12), lng = horizon('long', 9);
  // confidence: ADX scales how much we trust trend scores
  var conf = adx == null ? '—' : adx >= 25 ? 'High (strong trend)' : adx >= 20 ? 'Medium' : 'Low (choppy — be cautious)';
  return { intra: intra, swing: swing, long: lng, factors: factors, adxNote: adxNote, confidence: conf, overall: Math.round((intra.score + swing.score + lng.score) / 3) };
}

/* ---------- backtest ---------- */
function runBacktest(candles, ind, strategy) {
  var closes = ind.closes;
  var equity = [100], trades = [], inPos = false, entry = 0, entryIdx = 0, cash = 100, units = 0;
  var fee = 0.001;
  function signalAt(i) {
    if (strategy === 'ma') { var a = ind.sma20[i], b = ind.sma50[i]; if (a == null || b == null) return 0; return a > b ? 1 : -1; }
    if (strategy === 'rsi') { var r = ind.rsi[i]; if (r == null) return 0; if (!inPos && r < 30) return 1; if (inPos && r > 55) return -1; return 0; }
    if (strategy === 'macd') { var m = ind.macd.line[i], s = ind.macd.signal[i]; if (m == null || s == null) return 0; return m > s ? 1 : -1; }
    if (strategy === 'bb') { var pct = ind.bb.pctB[i]; if (pct == null) return 0; if (!inPos && pct < 0) return 1; if (inPos && pct > 0.5) return -1; return 0; }
    return 0;
  }
  for (var i = 1; i < closes.length; i++) {
    var sig = signalAt(i - 1);
    // execute at this candle's close (approx. next-candle fill)
    if (sig === 1 && !inPos) { units = cash / (closes[i] * (1 + fee)); cash = 0; inPos = true; entry = closes[i]; entryIdx = i; }
    else if (sig === -1 && inPos) {
      var proceeds = units * closes[i] * (1 - fee);
      var pnlPct = (closes[i] * (1 - fee)) / (entry * (1 + fee)) - 1;
      trades.push({ entryIdx: entryIdx, exitIdx: i, entry: entry, exit: closes[i], pnlPct: pnlPct * 100, win: pnlPct > 0 });
      cash = proceeds; units = 0; inPos = false;
    }
    equity.push(inPos ? units * closes[i] : cash);
  }
  var finalEq = last(equity);
  var bh = closes.length > 1 ? closes[closes.length - 1] / closes[0] * 100 : 100;
  var peak = -Infinity, maxDD = 0;
  equity.forEach(function (v) { if (v > peak) peak = v; var dd = peak ? (v - peak) / peak * 100 : 0; if (dd < maxDD) maxDD = dd; });
  var wins = trades.filter(function (t) { return t.win; });
  var grossW = wins.reduce(function (s, t) { return s + Math.max(t.pnlPct, 0); }, 0);
  var grossL = Math.abs(trades.reduce(function (s, t) { return s + Math.min(t.pnlPct, 0); }, 0));
  return {
    equity: equity, trades: trades, finalEq: finalEq,
    retPct: (finalEq - 100), bhPct: bh - 100,
    winRate: trades.length ? wins.length / trades.length * 100 : 0,
    profitFactor: grossL > 0 ? grossW / grossL : (grossW > 0 ? Infinity : 0),
    maxDD: maxDD, open: inPos
  };
}

/* ---------- up/down probability from historical setups ---------- */
function rsiZone(v) { if (v == null) return null; if (v >= 70) return 'overbought (70+)'; if (v >= 55) return 'strong (55–70)'; if (v >= 45) return 'mild bullish (45–55)'; if (v >= 30) return 'weak (30–45)'; return 'oversold (<30)'; }
function computeChances(candles, ind, scores, ai) {
  var n = candles.length;
  if (n < 70 || !scores) return null;
  // Next-candle odds are a closed-candle prediction: cache per closed candle
  // so live ticks cannot flip WAIT/BUY/SELL every second (and to skip the
  // O(evidence x horizons x history) recompute on every tick). MTF/memory
  // changes still invalidate via the key.
  var _ci = lastClosedIdx(candles, (typeof S !== 'undefined' && S.tf) || null);
  var _ck = null;
  try {
    _ck = S.mode + '|' + S.symbol + '|' + S.tf + '|' + n + '|' + candles[_ci].t + '|' + candles[_ci].c +
      '|' + (S.mtf && S.mtf.key === S.mode + '|' + S.symbol ? S.mtf.dir : 'x') +
      '|' + (S.aiMemory ? (S.aiMemory.n || 0) : 0) +
      '|' + (ai && ai.current ? Math.round(ai.current.p1 * 1000) : 'x') +
      '|' + (S.optionsEod && S.optionsEod.ok ? S.optionsEod.symbol + '@' + S.optionsEod.asOf : 'x');
    if (S._chancesCache && S._chancesCache.key === _ck) return S._chancesCache.val;
  } catch (e) { _ck = null; }
  var closes = ind.closes;
  var defs = [
    { label: 'Trend vs SMA20', state: function (i) { return ind.sma20[i] == null ? null : (closes[i] > ind.sma20[i] ? 'above' : 'below'); },
      detail: function (k) { return 'Price is ' + k + ' SMA20 (' + fmtPrice(last(ind.sma20)) + ')'; } },
    { label: 'Trend vs SMA50', state: function (i) { return ind.sma50[i] == null ? null : (closes[i] > ind.sma50[i] ? 'above' : 'below'); },
      detail: function (k) { return 'Price is ' + k + ' SMA50 (' + fmtPrice(last(ind.sma50)) + ')'; } },
    { label: 'RSI zone', state: function (i) { return rsiZone(ind.rsi[i]); },
      detail: function (k) { return 'RSI is ' + k + ' (now ' + (last(ind.rsi) != null ? last(ind.rsi).toFixed(1) : '—') + ')'; } },
    { label: 'MACD position', state: function (i) { return (ind.macd.line[i] == null || ind.macd.signal[i] == null) ? null : (ind.macd.line[i] > ind.macd.signal[i] ? 'above signal' : 'below signal'); },
      detail: function (k) { return 'MACD line is ' + k; } },
    { label: 'Last candle', state: function (i) { return candles[i].c >= candles[i].o ? 'green (bullish)' : 'red (bearish)'; },
      detail: function (k) { return 'Last candle was ' + k; } },
    { label: 'Bollinger zone', state: function (i) { var p = ind.bb.pctB[i]; if (p == null) return null; return p >= 0.8 ? 'upper band' : p <= 0.2 ? 'lower band' : 'middle'; },
      detail: function (k) { return 'Price is in the ' + k + ' zone (%B ' + (last(ind.bb.pctB) != null ? last(ind.bb.pctB).toFixed(2) : '—') + ')'; } },
    { label: 'Stochastic', state: function (i) { var v = ind.stoch.k[i]; if (v == null) return null; return v >= 80 ? 'overbought (80+)' : v <= 20 ? 'oversold (<20)' : v >= 50 ? 'upper half' : 'lower half'; },
      detail: function (k) { return 'Stochastic %K is ' + k; } }
  ];
  var horizons = [1, 5, 20];
  var lastIdx = lastClosedIdx(candles, (typeof S !== 'undefined' && S.tf) || null);
  var evidence = [];
  var scoreByH = { 1: scores.overall, 5: scores.intra.score, 20: scores.swing.score };
  // Horizon-specific base up-rate: small conditional samples are shrunk
  // toward this prior so 7/8 lucky matches cannot masquerade as 88% odds.
  var baseByH = {};
  horizons.forEach(function (h) {
    var up = 0, dn = 0, sum = 0, cnt = 0;
    for (var j = 40; j + h <= lastIdx; j++) { // label candle must be closed, never the forming bar
      var r = closes[j + h] / closes[j] - 1;
      if (r > 0) up++; else if (r < 0) dn++;
      sum += r; cnt++;
    }
    var resolved = up + dn;
    baseByH[h] = { upPct: resolved ? up / resolved * 100 : 50, avgRet: cnt ? sum / cnt * 100 : 0, cnt: cnt, resolved: resolved };
  });
  var EVIDENCE_PRIOR = 12; // pseudo-observations pulling tiny samples toward the base rate
  var blended = {};
  horizons.forEach(function (h) { blended[h] = { wsum: 0, psum: 0, rsum: 0 }; });
  defs.forEach(function (def) {
    var cur = def.state(Math.max(0, lastIdx)); // last CLOSED candle: forming-candle state flips tick to tick
    if (cur == null) return;
    var perH = {};
    horizons.forEach(function (h) {
      var up = 0, dn = 0, sum = 0, cnt = 0;
      for (var i = 40; i + h <= lastIdx; i++) { // closed labels only
        if (def.state(i) !== cur) continue;
        var fwd = closes[i + h] / closes[i] - 1;
        if (fwd > 0) up++; else if (fwd < 0) dn++;
        sum += fwd; cnt++;
      }
      var resolved = up + dn;
      var base = baseByH[h].upPct / 100;
      var shrunkPct = resolved > 0 ? ((up + EVIDENCE_PRIOR * base) / (resolved + EVIDENCE_PRIOR)) * 100 : null;
      perH[h] = { upPct: resolved > 0 ? up / resolved * 100 : null, shrunkPct: shrunkPct, avgRet: cnt ? sum / cnt * 100 : null, cnt: cnt, resolved: resolved };
      if (resolved >= 8 && shrunkPct != null) {
        var w = Math.min(3, Math.sqrt(resolved) / 4);
        blended[h].wsum += w; blended[h].psum += w * shrunkPct; blended[h].rsum += w * perH[h].avgRet;
      }
    });
    evidence.push({ label: def.label, detail: def.detail(cur), cur: cur, h1: perH[1], h5: perH[5], h20: perH[20] });
  });
  var out = { evidence: evidence, base: baseByH[1], horizons: {} };
  var aiModel = ai && ai.current ? ai : null;
  horizons.forEach(function (h) {
    var b = blended[h];
    var empP = b.wsum > 0 ? b.psum / b.wsum : null;
    var empR = b.wsum > 0 ? b.rsum / b.wsum : 0;
    var sc = clamp(scoreByH[h] || 0, -100, 100);
    var scoreP = 50 + sc * 0.32;
    var finalP = empP == null ? scoreP : clamp(0.65 * empP + 0.35 * scoreP, 3, 97);
    var aiP = null, aiW = 0, aiProven = false;
    if (aiModel && (h === 1 || h === 5)) {
      var v = aiModel.validation['h' + h];
      if (v) {
        aiP = (h === 1 ? aiModel.current.p1 : aiModel.current.p5) * 100;
        var aSkill = v.brierSkill != null ? v.brierSkill : 0;
        var aAuc = v.auc != null ? v.auc : 0.5;
        aiProven = aiHasEdge(aSkill, aAuc, v.acc, v.baseAcc, v.nVal);
        // Only meaningful out-of-sample skill earns weight; unproven models stay a tiny nudge.
        aiW = aiProven ? clamp(0.16 + aSkill * 8, 0.16, 0.40) : 0.05;
        var aiUse = aiProven ? aiP : 50 + (aiP - 50) * 0.4;
        finalP = clamp(aiW * aiUse + (1 - aiW) * finalP, 3, 97);
      }
    }
    var serverAdj = null;
    if (h === 1) {
      // MTF confluence nudge (max 3pp) + local-accuracy shrink toward 50.
      try {
        if (typeof S !== 'undefined' && S.mtf && S.mtf.key === S.mode + '|' + S.symbol && S.mtf.dir !== 0) {
          var agree = (finalP >= 50) === (S.mtf.dir > 0);
          // Nudge TOWARD the higher-timeframe trend: agreement strengthens the
          // lean, disagreement pulls odds back toward 50 (more WAIT). The old
          // formula always pushed odds away from 50 in the existing lean's
          // direction, so disagreement wrongly made the lean stronger.
          finalP = clamp(finalP + 3 * (S.mtf.dir > 0 ? 1 : -1), 3, 97);
          out.mtf = { tf: S.mtf.tf, dir: S.mtf.dir, agree: agree };
        }
        var la = (typeof localAcc === 'function') ? localAcc() : null;
        if (la && la.n >= 20) {
          var acc = la.hits / la.n;
          if (acc < 0.5) finalP = 50 + (finalP - 50) * clamp(acc / 0.5, 0.4, 1);
          out.localAcc = { n: la.n, acc: Math.round(acc * 100) };
        }
      } catch (e) {}
    }
    // Calibration: next-candle direction is close to a coin flip, so shrink
    // hard toward 50 and cap the displayed odds — never show 80-97% odds.
    // Walk-forward backtest (2027-01-01, BTC 15m/1h + Nifty 5m/15m/1d,
    // 3,222 steps): displayed odds were over-spread (e.g. 55-65% bucket
    // actually closed up ~50%), so h1 shrink tightened 0.55 -> 0.45.
    var shrink = h === 1 ? 0.45 : h === 5 ? 0.7 : 0.8;
    finalP = 50 + (finalP - 50) * shrink;
    // Self-learning calibration: if past predictions in this odds bucket
    // actually hit less often than predicted, pull further toward 50.
    if (h === 1) {
      try {
        var calib = storage('mp_calib2', {});
        var bucket = Math.floor(finalP / 10) * 10;
        var rec = calib[bucket];
        if (rec && rec.n >= 20 && rec.up != null) {
          // rec.up = how often price actually closed UP in this predicted
          // up-probability bucket. (Old mp_calib stored direction hits, which
          // pulled down-leaning odds upward — exactly backwards.)
          var actual = rec.up / rec.n * 100;
          finalP = clamp(0.5 * finalP + 0.5 * actual, 35, 65);
          out.calib = { bucket: bucket, n: rec.n, actual: Math.round(actual) };
        }
      } catch (e) {}
    }
    if (h === 1) {
      // Server-memory adjustment AFTER the 0.45 calibration shrink: the
      // validated blend/gate pp were previously diluted ~2.2x by the shrink
      // (and the gate shrink double-applied). Pattern/regime use the WORKER
      // taxonomy (workerPatternAt/workerRegimeAt) so buckets actually match
      // the server memory keys; display patterns are unchanged.
      var mem = activeAiMemory();
      if (mem) {
        var patNow = workerPatternAt(candles, lastIdx);
        var regNow = workerRegimeAt(candles, lastIdx);
        var prevUpNow = (lastIdx > 0 && candles[lastIdx] && candles[lastIdx - 1])
          ? (candles[lastIdx].c > candles[lastIdx - 1].c ? true : (candles[lastIdx].c < candles[lastIdx - 1].c ? false : null)) : null;
        var volNow = null;
        try {
          var rangeSum = 0, rangeN = 0;
          for (var vk = Math.max(0, lastIdx - 19); vk <= lastIdx; vk++) {
            if (candles[vk] && candles[vk].c > 0) { rangeSum += (candles[vk].h - candles[vk].l) / candles[vk].c; rangeN += 1; }
          }
          var avgRange = rangeN ? rangeSum / rangeN : 0;
          var curRange = candles[lastIdx] && candles[lastIdx].c > 0 ? (candles[lastIdx].h - candles[lastIdx].l) / candles[lastIdx].c : 0;
          if (avgRange > 0) volNow = curRange > avgRange * 1.4 ? 'vol-hi' : curRange < avgRange * 0.7 ? 'vol-lo' : 'vol-med';
        } catch (e) {}
        var mmNow = null;
        try { mmNow = marketMakerNow(candles, lastIdx); } catch (e) {}
        serverAdj = aiMemoryAdjust(finalP / 100, mem, patNow, regNow, prevUpNow, volNow, mmNow);
        if (serverAdj.applied) finalP = serverAdj.p * 100;
        out.memory = {
          n: mem.n || 0, applied: !!serverAdj.applied, adjPp: serverAdj.adjPp || 0,
          note: serverAdj.note || '', bucket: serverAdj.bucket || null,
          acc: mem.acc != null ? mem.acc : null, baseAcc: mem.baseAcc != null ? mem.baseAcc : null,
          brierSkill: mem.brierSkill != null ? mem.brierSkill : null,
          proven: !!mem.proven, recent: mem.recent || null,
          gateBlocked: !!serverAdj.gateBlocked, gateNote: serverAdj.gateNote || '',
          gateAcc: serverAdj.gateAcc != null ? serverAdj.gateAcc : null,
          selective: mem.selective || null, strong: mem.strong || null, auc: mem.auc != null ? mem.auc : null
        };
      }
    }
    if (h === 1) {
      // Options EOD context nudge (max ±2pp, previous session only).
      // Never creates TAKE alone: applyOptionsNudge cannot cross the
      // 52% confidence gate, and TAKE still needs a triggered close.
      try {
        var optPayload = activeOptionsEod();
        var optNudge = optionsNudgePp(optPayload);
        if (optPayload) {
          out.options = { symbol: optPayload.symbol, asOf: optPayload.asOf, stale: !!optPayload.stale,
            pcrOi: optPayload.signals.pcrOi, maxPain: optPayload.signals.maxPain,
            maxPainDistPct: optPayload.signals.maxPainDistPct, nudgePp: optNudge };
          if (optNudge) finalP = applyOptionsNudge(finalP, optNudge);
        }
      } catch (e) {}
    }
    finalP = clamp(finalP, h === 1 ? 35 : 30, h === 1 ? 65 : 70);
    out.horizons[h] = { p: Math.round(finalP), exp: empR, empP: empP == null ? null : Math.round(empP), scoreP: Math.round(scoreP), baseP: Math.round(baseByH[h].upPct), baseN: baseByH[h].resolved, aiP: aiP == null ? null : Math.round(aiP), aiW: Math.round(aiW * 100), aiProven: aiProven, serverAdjPp: serverAdj && serverAdj.applied ? serverAdj.adjPp : null };
  });
  if (aiModel) {
    var v1 = aiModel.validation.h1 || {}, v5 = aiModel.validation.h5 || null;
    out.ai = {
      p1: Math.round(aiModel.current.p1 * 100), p5: Math.round(aiModel.current.p5 * 100),
      baseP1: Math.round((aiModel.current.base1 || 0.5) * 100), baseP5: Math.round((aiModel.current.base5 || 0.5) * 100),
      expPct1: aiModel.current.expPct1 != null ? Math.round(aiModel.current.expPct1 * 100) / 100 : null,
      expPct5: aiModel.current.expPct5 != null ? Math.round(aiModel.current.expPct5 * 100) / 100 : null,
      valAcc: v1.acc != null ? v1.acc : null, baseAcc: v1.baseAcc != null ? v1.baseAcc : null,
      valAcc5: v5 && v5.acc != null ? v5.acc : null, baseAcc5: v5 && v5.baseAcc != null ? v5.baseAcc : null,
      auc: v1.auc != null ? v1.auc : null, skill: v1.brierSkill != null ? v1.brierSkill : null,
      auc5: v5 && v5.auc != null ? v5.auc : null, skill5: v5 && v5.brierSkill != null ? v5.brierSkill : null,
      rangeR2: v1.rangeR2 != null ? v1.rangeR2 : 0,
      proven: !!aiModel.current.edge1, proven5: !!aiModel.current.edge5,
      nVal: v1.nVal != null ? v1.nVal : 0, nVal5: v5 && v5.nVal != null ? v5.nVal : 0,
      folds: v1.folds != null ? v1.folds : 0,
      samples: aiModel.samples1,
      drivers: aiModel.current.drivers || []
    };
  }
  var strong = evidence.filter(function (e) { return e.h1.cnt >= 20 && e.h1.upPct != null; });
  var agree = strong.filter(function (e) { return (e.h1.upPct >= 50) === (out.horizons[1].p >= 50); }).length;
  out.confidence = strong.length === 0 ? 'Low' : (agree / strong.length >= 0.75 && strong.length >= 4) ? 'Higher' : (agree / strong.length >= 0.55 ? 'Medium' : 'Low — signals conflict');
  try { if (_ck) S._chancesCache = { key: _ck, val: out }; } catch (e) {}
  return out;
}

/* ---------- rule-based suggestions ---------- */
function makeSuggestions(candles, ind, scores, chances, plan) {
  var items = [];
  if (!candles.length || !scores) return items;
  var price = last(ind.closes), atr = last(ind.atr), cur = (S.meta && S.meta.currency) || '';
  var sw = swingLevels(candles, price);
  var res = sw.above.length ? sw.above[0] : null, sup = sw.below.length ? sw.below[0] : null;
  var rsi = last(ind.rsi), adx = last(ind.adx);
  if (!plan) plan = buildTradePlan(candles, ind, scores, chances, (typeof S !== 'undefined' && S.ai) || null);
  function add(type, icon, title, detail, levels) { items.push({ type: type, icon: icon, title: title, detail: detail, levels: levels || null }); }
  function planLevels(pl) {
    if (!pl) return null;
    var lv = {};
    lv['Entry trigger (' + (pl.dir > 0 ? 'close above' : 'close below') + ')'] = fmtPriceTxt(pl.trigger, cur);
    lv['Stop-loss (2×ATR)'] = fmtPriceTxt(pl.stop, cur);
    lv['Target 1 (1.5R)'] = fmtPriceTxt(pl.target1, cur);
    lv['Target 2 (2R)'] = fmtPriceTxt(pl.target2, cur);
    lv['Chance target before stop (past brackets, unconditional)'] = pl.chance != null ? pl.chance + '%' : '—';
    return lv;
  }
  if (plan && plan.dir > 0) {
    add('buy', '🟢', 'Bias: consider LONG setups only', 'Overall score is positive' + (adx != null ? ' and ADX ' + adx.toFixed(0) + ' shows ' + (adx >= 25 ? 'a strong trend — ride it' : 'a developing trend') : '') + '. ' + (plan.basis ? 'Setup: ' + plan.basis + '. ' : '') + 'Wait for the entry trigger rather than chasing, and place the stop below it.',
      planLevels(plan.main));
  } else if (plan && plan.dir < 0) {
    add('sell', '🔴', 'Bias: avoid buying / consider SHORT setups', 'Overall score is negative' + (adx != null ? ' (ADX ' + adx.toFixed(0) + ')' : '') + '. ' + (plan.basis ? 'Setup: ' + plan.basis + '. ' : '') + 'Prefer selling rallies near resistance or waiting for the entry trigger, and keep the stop above it.',
      planLevels(plan.main));
  } else {
    var triggerLv = {};
    if (plan && plan.bull) triggerLv['Bullish trigger — close above resistance'] = fmtPriceTxt(plan.bull.trigger, cur) + ' · stop ' + fmtPriceTxt(plan.bull.stop, cur) + ' · target ' + fmtPriceTxt(plan.bull.target1, cur) + (plan.bull.chance != null ? ' · past bracket hit ' + plan.bull.chance + '%' : '');
    else if (res) triggerLv['Bullish trigger — close above resistance'] = fmtPriceTxt(res.price, cur);
    if (plan && plan.bear) triggerLv['Bearish trigger — close below support'] = fmtPriceTxt(plan.bear.trigger, cur) + ' · stop ' + fmtPriceTxt(plan.bear.stop, cur) + ' · target ' + fmtPriceTxt(plan.bear.target1, cur) + (plan.bear.chance != null ? ' · past bracket hit ' + plan.bear.chance + '%' : '');
    else if (sup) triggerLv['Bearish trigger — close below support'] = fmtPriceTxt(sup.price, cur);
    if (last(ind.sma20) != null && price < last(ind.sma20)) triggerLv['Trend repair — close above SMA20'] = fmtPriceTxt(last(ind.sma20), cur);
    if (last(ind.sma200) != null && price < last(ind.sma200)) triggerLv['Long-term repair — close above SMA200'] = fmtPriceTxt(last(ind.sma200), cur);
    var oddsP = chances && chances.horizons && chances.horizons[1] ? chances.horizons[1].p : null;
    var why;
    if (plan && plan.basis) why = plan.basis.charAt(0).toUpperCase() + plan.basis.slice(1) + '.';
    else if (Math.abs(scores.overall) >= 25 && oddsP != null && ((scores.overall > 0 && oddsP < 45) || (scores.overall < 0 && oddsP > 55))) {
      why = 'Trend score and next-candle odds point in opposite directions, so there is no directional call.';
    } else if (Math.abs(scores.overall) >= 25 && oddsP != null && Math.abs(oddsP - 50) > 4) {
      why = 'Trend score and next-candle odds do not agree yet, so there is no directional call.';
    } else if (Math.abs(scores.overall) < 15) {
      why = 'Score is close to zero and next-candle odds are near 50/50, so direction is unclear. The best trade right now may be no trade.';
    } else {
      why = 'Trend score is not strong enough to call a direction yet. Watch these conditional breakout triggers:';
    }
    add('info', '🟡', 'Bias: NEUTRAL — wait for a trigger', why + ' Two breakout plans with stop-loss and historical hit-rate:',
      Object.keys(triggerLv).length ? triggerLv : null);
  }
  if (plan && plan.dir !== 0) {
    var trig = triggersList(price, res, sup, ind);
    if (trig) add('info', '🎯', 'Invalidation triggers', 'If price closes beyond these levels, the current bias is likely wrong:', trig);
  }
  if (rsi != null && rsi >= 70) add('warn', '⚠️', 'Overbought (RSI ' + rsi.toFixed(0) + ')', 'Momentum is stretched — chasing here has poor risk:reward. Wait for a dip or a bullish consolidation.');
  if (rsi != null && rsi <= 30) add('warn', '⚠️', 'Oversold (RSI ' + rsi.toFixed(0) + ')', 'Downside momentum is stretched — a bounce is possible, but only trust it if price reclaims SMA20 or forms a bullish pattern.');
  if (res && (res.price - price) / price * 100 < 1.5) add('warn', '🧱', 'Resistance just above at ' + fmtPriceTxt(res.price, cur), 'Price is within 1.5% of a swing resistance (×' + res.touches + ' touches). Buying right here risks hitting the ceiling — wait for a breakout close above it.');
  if (sup && (price - sup.price) / price * 100 < 1.5) add('info', '🛟', 'Support just below at ' + fmtPriceTxt(sup.price, cur), 'Price is within 1.5% of a swing support (×' + sup.touches + ' touches) — a bounce zone if buyers defend it.');
  var patSlice = candles.slice(Math.max(0, candles.length - 6));
  var pats = detectPatterns(patSlice, 3);
  var seenPat = {};
  pats.forEach(function (p) {
    // Only the freshest instance of each pattern belongs in Suggestions (avoid duplicates)
    if (seenPat[p.name]) return;
    seenPat[p.name] = true;
    var age = patSlice.length - 1 - p.idx;
    var ageLab = age > 0 ? ' (' + age + ' candle' + (age > 1 ? 's' : '') + ' ago)' : '';
    var ageNote = age > 0 ? ' Formed ' + age + ' candle' + (age > 1 ? 's' : '') + ' ago — wait for confirmation.' : '.';
    if (p.dir === 'bullish') add('buy', '🕯️', 'Pattern: ' + p.name + ageLab, p.desc + ageNote);
    else if (p.dir === 'bearish') add('sell', '🕯️', 'Pattern: ' + p.name + ageLab, p.desc + ageNote);
  });
  if (chances && chances.horizons[1]) {
    var h1c = chances.horizons[1], p = h1c.p, empP = h1c.empP;
    var confTxt = chances.confidence ? ' Confidence: ' + chances.confidence + '.' : '';
    var aiTxt = chances.ai && chances.ai.proven ? ' + proven AI' : '';
    var lowTxt = /low/i.test(String(chances.confidence || '')) ? ' Signal agreement is low — treat as weak.' : '';
    var memAdjTxt = chances.memory && chances.memory.applied ? ' Server memory calibration trim: ' + (chances.memory.adjPp >= 0 ? '+' : '') + chances.memory.adjPp + ' pp.' : '';
    if (p >= 60) {
      add('info', '📊', 'Next-candle odds lean UP (' + p + '% blended)', 'Trend score' + aiTxt + ' and similar past setups blend to roughly ' + p + '% up' + (empP != null ? ' (similar past setups closed higher about ' + empP + '% of the time, sample-shrunk)' : '') + '.' + memAdjTxt + confTxt + lowTxt + ' Odds are not certainty — size small.');
    } else if (p <= 40) {
      add('info', '📊', 'Next-candle odds lean DOWN (' + (100 - p) + '% blended)', 'Trend score' + aiTxt + ' and similar past setups blend to roughly ' + (100 - p) + '% down' + (empP != null ? ' (similar past setups closed lower about ' + (100 - empP) + '% of the time, sample-shrunk)' : '') + '.' + memAdjTxt + confTxt + lowTxt + ' Avoid catching the fall unless a bullish reversal confirms.');
    }
  }
  var mem = activeAiMemory();
  if (mem && mem.n >= 8) {
    var memDetail = '';
    if (mem.acc != null && mem.baseAcc != null) memDetail += 'Direction hit ' + mem.acc + '% vs ' + mem.baseAcc + '% baseline across stored out-of-sample forecasts. ';
    if (mem.brierSkill != null) memDetail += 'Brier skill ' + (mem.brierSkill >= 0 ? '+' : '') + (mem.brierSkill * 100).toFixed(1) + '%. ';
    if (mem.recent && mem.recent.acc != null) memDetail += 'Recent form (last ' + mem.recent.n + '): ' + mem.recent.acc + '%. ';
    if (mem.proven) memDetail += 'Meets the skill gate, but still odds — not certainty. ';
    else memDetail += 'Not yet a proven edge — memory only applies a small calibration trim, never an override. ';
    if (chances && chances.memory && chances.memory.applied) memDetail += 'Applied to next-candle odds: ' + (chances.memory.adjPp >= 0 ? '+' : '') + chances.memory.adjPp + ' pp calibration trim. ';
    memDetail += 'Stored on the server and updated as each candle closes.';
    add('info', '🧠', 'Server memory: ' + mem.n + ' resolved forecasts' + (mem.proven ? ' (skill gate passed)' : ' (learning)'), memDetail);
  }
  if (chances && chances.ai && chances.ai.valAcc != null) {
    var aiInfo = chances.ai, aiProb = aiInfo.p1;
    // Only show the AI card in Suggestions when walk-forward validation proves an edge
    // (the AI panel still shows the unproven lean with its honesty caveat).
    if (aiInfo.proven && Math.abs(aiProb - 50) >= 2) {
      var aiDirTxt = aiProb >= 50 ? 'UP ' + aiProb + '%' : 'DOWN ' + (100 - aiProb) + '%';
      var aiExp = aiInfo.expPct1 != null ? ' Typical next-candle move ±' + Math.abs(aiInfo.expPct1).toFixed(2) + '% (ATR-based).' : '';
      add('info', '🤖', 'AI model: next candle ' + aiDirTxt, 'Trained on ' + aiInfo.samples + ' past candles (previous data), applied to the last closed candle. Walk-forward check on ' + aiInfo.nVal + ' unseen candles: ' + aiInfo.valAcc + '% direction accuracy vs ' + aiInfo.baseAcc + '% baseline, Brier skill ' + (aiInfo.skill >= 0 ? '+' : '') + (aiInfo.skill * 100).toFixed(2) + '% (calibrated).' + aiExp + ' Modest odds, not certainty.');
    }
  }
  if (S.newsSentiment && (S.newsSentiment.pos + S.newsSentiment.neg) >= 3) {
    if (S.newsSentiment.neg > S.newsSentiment.pos + 1) add('warn', '📰', 'News mood is negative', S.newsSentiment.neg + ' negative vs ' + S.newsSentiment.pos + ' positive recent headlines for this symbol — check the News tab before trading.');
    else if (S.newsSentiment.pos > S.newsSentiment.neg + 1) add('info', '📰', 'News mood is positive', S.newsSentiment.pos + ' positive vs ' + S.newsSentiment.neg + ' negative recent headlines — supportive, but verify the source stories.');
  }
  var closes = ind.closes, rets = [];
  for (var i = 1; i < closes.length; i++) if (closes[i - 1] > 0) rets.push(Math.log(closes[i] / closes[i - 1]));
  if (rets.length > 30) {
    var vol30 = std(rets.slice(-30)) * Math.sqrt(30) * 100;
    if (vol30 >= 18) add('warn', '🌪️', 'High volatility (~' + vol30.toFixed(0) + '% over 30 candles)', 'This instrument moves a lot on this timeframe. Use the Risk Calculator, keep risk ≤1% per trade, and widen stops using ATR instead of guessing.');
  }
  return items.slice(0, 9);
}
function triggersList(price, res, sup, ind) {
  var cur = (S.meta && S.meta.currency) || '', o = {};
  if (res) o['Bullish trigger — close above resistance'] = fmtPriceTxt(res.price, cur);
  if (sup) o['Bearish trigger — close below support'] = fmtPriceTxt(sup.price, cur);
  if (last(ind.sma20) != null && price < last(ind.sma20)) o['Trend repair — close above SMA20'] = fmtPriceTxt(last(ind.sma20), cur);
  if (last(ind.sma200) != null && price < last(ind.sma200)) o['Long-term repair — close above SMA200'] = fmtPriceTxt(last(ind.sma200), cur);
  return Object.keys(o).length ? o : null;
}

/* ---------- forward-return distribution (what tends to happen next) ---------- */
function kCandleStats(candles, k) {
  var closes = candles.map(function (c) { return c.c; });
  var rets = [];
  for (var i = 0; i + k < closes.length; i++) if (closes[i] > 0) rets.push(closes[i + k] / closes[i] - 1);
  if (rets.length < 12) return null;
  rets.sort(function (a, b) { return a - b; });
  function q(p) { var idx = (rets.length - 1) * p, lo = Math.floor(idx), hi = Math.ceil(idx); return rets[lo] + (rets[hi] - rets[lo]) * (idx - lo); }
  var up = rets.filter(function (r) { return r > 0; }).length / rets.length * 100;
  return { p10: q(0.1), p25: q(0.25), med: q(0.5), p75: q(0.75), p90: q(0.9), up: up, n: rets.length };
}
/* ---------- hold-time simulation: target vs stop, from every historical entry ---------- */
function simulateHold(candles, risk, reward, dir, maxHold, atrSeries, riskMult, rewardMult) {
  dir = dir || 1; maxHold = maxHold || 120;
  if (!candles.length || !(risk > 0) || !(reward > 0)) return null;
  var wins = 0, losses = 0, open = 0, winHold = [], lossHold = [], rSum = 0;
  for (var i = Math.min(30, candles.length - 2); i < candles.length - 1; i++) {
    var entry = candles[i].c;
    /* When an ATR series is supplied, each historical bracket is scaled to
       the volatility AT THAT TIME (riskMult×ATR stop, rewardMult×ATR target)
       instead of applying today's ATR to old, calmer/wilder regimes — the
       old way overstated hit-rate after volatility expanded and understated
       it after volatility contracted. */
    var rI = risk, rwI = reward;
    if (atrSeries && atrSeries[i] > 0 && riskMult > 0 && rewardMult > 0) { rI = riskMult * atrSeries[i]; rwI = rewardMult * atrSeries[i]; }
    var stop = entry - dir * rI, target = entry + dir * rwI;
    var outcome = 0, held = 0;
    for (var j = i + 1; j < Math.min(candles.length, i + 1 + maxHold); j++) {
      held = j - i;
      var c = candles[j];
      var hitStop = dir > 0 ? c.l <= stop : c.h >= stop;
      var hitTgt = dir > 0 ? c.h >= target : c.l <= target;
      if (hitStop && hitTgt) { outcome = -1; break; } // conservative: assume stop filled first
      if (hitStop) { outcome = -1; break; }
      if (hitTgt) { outcome = 1; break; }
    }
    if (outcome === 1) { wins++; winHold.push(held); rSum += rwI / rI; }
    else if (outcome === -1) { losses++; lossHold.push(held); rSum -= 1; }
    else open++;
  }
  var done = wins + losses;
  function med(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }
  var within = {};
  [5, 10, 20, 50].forEach(function (n) { within[n] = wins ? winHold.filter(function (d) { return d <= n; }).length / wins * 100 : 0; });
  return {
    winProb: done ? wins / done * 100 : null, wins: wins, losses: losses, open: open,
    medWinHold: med(winHold), medLossHold: med(lossHold),
    within: within, expR: done ? rSum / done : null
  };
}

/* ---------- unified trade plan: one direction, trigger, stop, targets and chance ----------
   Every panel (Suggestions, Simple view, Levels ATR plan, Entry & Exit, Chances) reads
   from this single plan so triggers, stop-loss, targets and historical hit-rate can
   never disagree with each other. Direction needs the trend score and next-candle odds
   to agree; a genuinely mixed read stays neutral and shows two-sided breakout plans. */
function buildTradePlan(candles, ind, scores, chances, ai) {
  if (!candles || !candles.length || !ind || !ind.atr) return null;
  var price = last(candles).c, atr = last(ind.atr);
  if (!(price > 0) || !(atr > 0)) return null;
  var p = chances && chances.horizons && chances.horizons[1] ? chances.horizons[1].p : null;
  var sc = scores && isFinite(scores.overall) ? scores.overall : 0;
  var aiP = ai && ai.current && ai.current.p1 != null ? Math.round(ai.current.p1 * 100) : null;
  var sw = swingLevels(candles, candles.length >= 3 ? candles[candles.length - 3].c : price);
  var res = sw.above.length ? sw.above[0] : null, sup = sw.below.length ? sw.below[0] : null;
  var odds = p == null ? 50 : p;
  var provenAi = !!(ai && ai.current && ai.current.edge1);
  var dir = 0, basis = '';
  // Decisive trend-score bias (the rule-based read that worked well): score >= +25 / <= -25
  // calls the direction unless next-candle odds strongly contradict it (>10 points against).
  if (sc >= 20 && odds >= 51) { dir = 1; basis = 'trend score is strongly positive and next-candle odds are not against it'; }
  else if (sc <= -20 && odds <= 49) { dir = -1; basis = 'trend score is strongly negative and next-candle odds are not against it'; }
  else if (p != null && odds >= 58 && provenAi && aiP != null && aiP >= 53) { dir = 1; basis = 'proven AI edge and next-candle odds lean up'; }
  else if (p != null && odds <= 42 && provenAi && aiP != null && aiP <= 47) { dir = -1; basis = 'proven AI edge and next-candle odds lean down'; }
  // Multi-timeframe agreement gate: a directional call needs the higher
  // timeframe trend on the same side. Walk-forward backtest (2027-01-01,
  // 3,222 steps): plan calls with higher-TF agreement hit ~53% next candle
  // vs ~48-49% when the higher timeframe was neutral/against, so a
  // disagreeing higher-TF trend stays WAIT (conditional bracket still
  // shown). A genuinely strong move (|score| >= 55) is not blocked by a
  // merely neutral higher timeframe, so clear moves can still call a
  // direction. If higher-TF data has not loaded yet, do not block on
  // missing data.
  try {
    var mtf = (typeof S !== 'undefined') ? S.mtf : null;
    if (dir !== 0 && mtf && mtf.key === S.mode + '|' + S.symbol && mtf.tf === higherTf(S.tf)) {
      if (mtf.dir === dir) basis += '; higher timeframe (' + mtf.tf.toUpperCase() + ') trend agrees';
      else if (mtf.dir === 0) basis += '; higher timeframe (' + mtf.tf.toUpperCase() + ') is neutral';
      else if (Math.abs(sc) >= 45) basis += '; higher timeframe disagrees but the move is strong — smaller size';
      else {
        basis = 'higher timeframe (' + mtf.tf.toUpperCase() + ') trend does not agree yet, so this stays a WAIT — wait for both timeframes to line up or a candle close beyond a trigger';
        dir = 0;
      }
    }
  } catch (e) { /* MTF state not ready — keep the score/odds call */ }
  // Neutral lean (used only for the conditional bracket shown in Simple view)
  var comp = (odds - 50) * 0.5 + sc * 0.25 + (aiP != null ? (aiP - 50) * 0.15 : 0);
  var leanDir = comp >= 1 ? 1 : comp <= -1 ? -1 : (sc < 0 || (sc === 0 && aiP != null && aiP < 50) ? -1 : 1);
  var stopDist = Math.min(2 * atr, price * 0.25), tgtDist = stopDist * 1.5; // cap risk distance: negative stops never
  /* Trigger anchor: the close BEFORE the last closed candle. The old trigger
     was live-price ±0.25/0.75×ATR, so it chased every tick/replan (always the
     same distance away, never a real level) and the "confirmed" check then
     compared the last closed candle against a trigger invented after it
     closed — spurious TRIGGERED when price fell back, missed confirmation
     when it ran. Anchoring to refClose makes the trigger a fixed level for
     the whole candle: the last closed candle closing beyond it is a genuine
     confirmation, and the forming candle crossing it is a genuine GET READY. */
  var refIdx = candles.length >= 3 ? candles.length - 3 : candles.length - 1;
  var refClose = candles[refIdx].c;
  var atrRef = ind.atr[refIdx] > 0 ? ind.atr[refIdx] : atr;
  function bracket(d, trigger, src) {
    var stop = trigger - d * stopDist;
    var target1 = trigger + d * tgtDist;
    var target2 = trigger + d * 2 * stopDist;
    var sim = simulateHold(candles, stopDist, tgtDist, d, 120, ind.atr, 2, 3);
    var chance = sim && sim.winProb != null ? Math.round(sim.winProb) : null;
    // chance counts RESOLVED brackets only (unresolved excluded) — carry n so
    // the UI labels it honestly instead of implying every past setup resolved.
    return { dir: d, trigger: trigger, triggerSrc: src || 'atr', stop: stop, target1: target1, target2: target2, stopDist: stopDist, tgtDist: tgtDist, chance: chance, chanceN: sim ? sim.wins + sim.losses : 0, chanceOpen: sim ? sim.open : 0, rr: 1.5 };
  }
  // Only use a swing level as a trigger when it is close enough to the anchor
  // close to be actionable; otherwise a fixed 0.5×ATR breakout level from the
  // anchor close (same rule for directional and conditional plans — the old
  // 0.25 vs 0.75 split made the main trigger jump when direction flipped).
  var maxTrigDist = Math.min(Math.max(1.5 * atrRef, refClose * 0.002), 2 * atrRef); // swing trigger must stay actionable (was 375pts on Nifty)
  function nearRes(l) { return l && l.price > refClose && l.price - refClose <= maxTrigDist; }
  function nearSup(l) { return l && l.price < refClose && refClose - l.price <= maxTrigDist; }
  var grindIdx = Math.max(0, refIdx - 5); var grindClose = candles[grindIdx].c;
  var bullTrig = Math.min(refClose + 0.5 * atrRef, Math.max(grindClose + 0.5 * atrRef, refClose + 0.1 * atrRef));
  var bearTrig = Math.max(refClose - 0.5 * atrRef, Math.min(grindClose - 0.5 * atrRef, refClose - 0.1 * atrRef));
  var bull = bracket(1, nearRes(res) ? res.price : bullTrig, nearRes(res) ? 'swing resistance' : 'breakout level (steady-trend anchor)');
  var bear = bracket(-1, nearSup(sup) ? sup.price : bearTrig, nearSup(sup) ? 'swing support' : 'breakdown level (steady-trend anchor)');
  var main = dir > 0 ? bull : dir < 0 ? bear : (leanDir > 0 ? bull : bear);
  main.dir = dir !== 0 ? dir : leanDir;
  main.conditional = dir === 0;
  main.basis = basis;
  var plan = {
    price: price, atr: atr, dir: dir, leanDir: leanDir, basis: basis,
    main: main, bull: bull, bear: bear, res: res, sup: sup,
    oddsUp: p, score: sc, aiP: aiP, biased: dir !== 0,
    triggerRefClose: refClose, triggerRefT: candles[refIdx].t
  };
  /* Anti-flapping with a hard cap: levels stay stable for at most 90s
     (not the whole candle — on 1D that froze WAIT for a day), and a
     direction/conditional change re-plans immediately so a clear move
     developing mid-candle is never hidden by the freeze. */
  try {
    var candleT = last(candles).t;
    var key = S.mode + '|' + S.symbol + '|' + S.tf + '|' + candleT;
    var cache = S._stablePlan;
    if (cache && cache.key === key && cache.plan && Date.now() - (cache.at || 0) < 90000
        && cache.plan.dir === plan.dir && cache.plan.main.conditional === plan.main.conditional) {
      var frozen = cache.plan;
      frozen.price = price; frozen.atr = atr;
      frozen.score = sc; frozen.oddsUp = p; frozen.aiP = aiP; frozen.basis = basis;
      return frozen;
    }
    S._stablePlan = { key: key, plan: plan, at: Date.now() };
  } catch (e) { /* S not ready yet — return the fresh plan */ }
  return plan;
}

/* ---------- Monte Carlo "time machine": replay the next N candles thousands of times ---------- */
function monteCarlo(candles, entry, stop, target, dir, horizon, replays, seed) {
  horizon = horizon || 78; replays = replays || 10000; seed = seed || 19;
  if (!candles || candles.length < 30 || !(entry > 0) || !(stop > 0) || !(target > 0)) return null;
  var closes = candles.map(function (c) { return c.c; });
  var rets = [];
  for (var i = Math.max(1, closes.length - 250); i < closes.length; i++) if (closes[i - 1] > 0) rets.push(closes[i] / closes[i - 1] - 1);
  if (rets.length < 20) return null;
  var s = seed % 2147483647; if (s <= 0) s += 2147483646;
  function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
  var risk = Math.abs(entry - stop), reward = Math.abs(target - entry);
  if (!(risk > 0)) return null;
  var wins = 0, losses = 0, flats = 0, finals = [], pathSamples = [];
  for (var k = 0; k < horizon; k++) pathSamples.push([]);
  for (var r = 0; r < replays; r++) {
    var p = entry, res = null, resR = null;
    for (var j = 0; j < horizon; j++) {
      p = p * (1 + rets[(rnd() * rets.length) | 0]);
      pathSamples[j].push(p);
      if (res === null) {
        if (dir > 0) { if (p <= stop) { res = 'loss'; resR = -1; } else if (p >= target) { res = 'win'; resR = reward / risk; } }
        else { if (p >= stop) { res = 'loss'; resR = -1; } else if (p <= target) { res = 'win'; resR = reward / risk; } }
      }
    }
    if (res === 'win') wins++; else if (res === 'loss') losses++; else flats++;
    finals.push(resR === null ? (p - entry) / risk * dir : resR);
  }
  finals.sort(function (a, b) { return a - b; });
  function q(arr, p) { var idx = (arr.length - 1) * p, lo = Math.floor(idx), hi = Math.ceil(idx); return arr[lo] + (arr[hi] - arr[lo]) * (idx - lo); }
  var bands = pathSamples.map(function (arr) { arr.sort(function (a, b) { return a - b; }); return { p10: q(arr, .1), p50: q(arr, .5), p90: q(arr, .9) }; });
  var expR = finals.reduce(function (a, b) { return a + b; }, 0) / finals.length;
  var lo = -2, hi = 4, bins = 24, hist = new Array(bins).fill(0);
  finals.forEach(function (v) { var b = Math.floor((clamp(v, lo, hi) - lo) / (hi - lo) * bins); hist[Math.min(bins - 1, b)]++; });
  return { win: wins / replays * 100, loss: losses / replays * 100, flat: flats / replays * 100, expR: expR,
    p5: q(finals, .05), p25: q(finals, .25), p50: q(finals, .5), p75: q(finals, .75), p95: q(finals, .95),
    bands: bands, hist: hist, histLo: lo, histHi: hi, replays: replays, horizon: horizon, risk: risk, reward: reward };
}
function drawHistogram(cv, hist, lo, hi) {
  if (!cv) return;
  var fit = fitCanvas(cv), ctx = fit.ctx, W = fit.w, H = fit.h;
  ctx.clearRect(0, 0, W, H);
  var max = Math.max.apply(null, hist) || 1;
  var padB = 18, padT = 8, bw = W / hist.length;
  hist.forEach(function (v, i) {
    var value = lo + (i + 0.5) / hist.length * (hi - lo);
    var h = v / max * (H - padT - padB);
    ctx.fillStyle = value >= 0 ? 'rgba(22,199,132,.75)' : 'rgba(234,57,67,.75)';
    ctx.fillRect(i * bw + 1, H - padB - h, bw - 2, h);
  });
  ctx.strokeStyle = cssVar('--line'); ctx.beginPath(); ctx.moveTo(0, H - padB); ctx.lineTo(W, H - padB); ctx.stroke();
  ctx.fillStyle = cssVar('--mu'); ctx.font = '11px system-ui';
  [lo, lo + (hi - lo) / 2, hi].forEach(function (lab, i) {
    var x = (lab - lo) / (hi - lo) * W;
    ctx.fillText((lab > 0 ? '+' : '') + lab + 'R', clamp(x - 10, 2, W - 30), H - 5);
  });
  var zeroX = (0 - lo) / (hi - lo) * W;
  ctx.setLineDash([3, 3]); ctx.strokeStyle = cssVar('--mu');
  ctx.beginPath(); ctx.moveTo(zeroX, padT); ctx.lineTo(zeroX, H - padB); ctx.stroke(); ctx.setLineDash([]);
}
function drawFan(cv, bands, entry) {
  if (!cv || !bands || !bands.length) return;
  var fit = fitCanvas(cv), ctx = fit.ctx, W = fit.w, H = fit.h;
  ctx.clearRect(0, 0, W, H);
  var padR = 62, padL = 8, padT = 10, padB = 14;
  var lo = Infinity, hi = -Infinity;
  bands.forEach(function (b) { lo = Math.min(lo, b.p10); hi = Math.max(hi, b.p90); });
  lo = Math.min(lo, entry); hi = Math.max(hi, entry);
  var rg = (hi - lo) || 1; lo -= rg * 0.05; hi += rg * 0.05; rg = hi - lo;
  function X(i) { return padL + i / Math.max(1, bands.length - 1) * (W - padL - padR); }
  function Y(p) { return padT + (hi - p) / rg * (H - padT - padB); }
  ctx.strokeStyle = cssVar('--line'); ctx.fillStyle = cssVar('--mu'); ctx.font = '11px system-ui';
  for (var g = 0; g <= 4; g++) {
    var p = lo + rg * g / 4;
    ctx.beginPath(); ctx.moveTo(padL, Y(p)); ctx.lineTo(W - padR, Y(p)); ctx.stroke();
    ctx.fillText(fmtPrice(p), W - padR + 5, Y(p) + 4);
  }
  var grad = ctx.createLinearGradient(0, padT, 0, H);
  grad.addColorStop(0, 'rgba(139,92,246,.30)'); grad.addColorStop(1, 'rgba(34,211,238,.18)');
  ctx.beginPath();
  bands.forEach(function (b, i) { i ? ctx.lineTo(X(i), Y(b.p90)) : ctx.moveTo(X(i), Y(b.p90)); });
  for (var i2 = bands.length - 1; i2 >= 0; i2--) ctx.lineTo(X(i2), Y(bands[i2].p10));
  ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); bands.forEach(function (b, i) { i ? ctx.lineTo(X(i), Y(b.p50)) : ctx.moveTo(X(i), Y(b.p50)); });
  ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.setLineDash([4, 4]); ctx.strokeStyle = cssVar('--mu');
  ctx.beginPath(); ctx.moveTo(padL, Y(entry)); ctx.lineTo(W - padR, Y(entry)); ctx.stroke(); ctx.setLineDash([]);
}

/* ---------- resample (for 4H stocks from 60m) ---------- */
function resample(candles, group) {
  if (group <= 1) return candles;
  var out = [];
  for (var i = 0; i < candles.length; i += group) {
    var slice = candles.slice(i, i + group);
    out.push({
      t: slice[0].t, o: slice[0].o,
      h: Math.max.apply(null, slice.map(function (c) { return c.h; })),
      l: Math.min.apply(null, slice.map(function (c) { return c.l; })),
      c: slice[slice.length - 1].c,
      v: slice.reduce(function (s, c) { return s + (c.v || 0); }, 0)
    });
  }
  return out;
}
/* ---------- data fetching ---------- */
function fetchTimeout(url, ms, opts) {
  var ctrl = new AbortController();
  var to = setTimeout(function () { ctrl.abort(); }, ms || 12000);
  var init = Object.assign({ signal: ctrl.signal, cache: 'no-store' }, opts || {});
  return fetch(url, init).then(function (r) {
    /* keep timer running until body consumed: headers-only timeout let r.json() hang forever */
    if (!r.ok) {
      return r.text().catch(function () { return ''; }).then(function (t) {
        throw new Error('HTTP ' + r.status + (t ? ': ' + t.slice(0, 160) : ''));
      });
    }
    return r;
  }, function (err) {
    clearTimeout(to);
    throw err;
  });
}
function fetchJSON(url, ms) { return fetchTimeout(url, ms).then(function (r) { return r.json(); }); }

/* Live-data cache TTL: kept below the 1s poll interval so every refresh
   tick re-fetches and the forming candle (and its patterns) update in real
   time. The cache only dedupes simultaneous calls and backs up network errors. */
var LIVE_CACHE_MS = 800;
var BINANCE_CACHE_MAX_AGE_MS = 15 * 60000; // stale-cache fallback cap: older = dead, never beats a fresh source
function cachedBinanceKlines(symbol, interval) {
  try {
    var c = JSON.parse(localStorage.getItem('mp_kl_' + symbol + '_' + interval) || 'null');
    if (c && c.rows && c.rows.length && c.at && Date.now() - c.at <= BINANCE_CACHE_MAX_AGE_MS) return c;
  } catch (e) {}
  return null;
}
function binanceKlines(symbol, interval, limit, opts) {
  var key = 'mp_kl_' + symbol + '_' + interval;
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { cached = null; }
  if (cached && cached.rows && cached.rows.length && Date.now() - cached.at < LIVE_CACHE_MS) return Promise.resolve(cached.rows);
  return fetchJSON('https://api.binance.com/api/v3/klines?symbol=' + encodeURIComponent(symbol) + '&interval=' + interval + '&limit=' + (limit || 500))
    .then(function (rows) {
      if (!Array.isArray(rows)) throw new Error('Unexpected response for ' + symbol);
      var out = rows.map(function (k) { return { t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }; });
      try {
        localStorage.setItem(key, JSON.stringify({ at: Date.now(), rows: out }));
        var keys = [];
        for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('mp_kl_') === 0) keys.push(k); }
        while (keys.length > 20) localStorage.removeItem(keys.shift());
      } catch (e) { /* cache is optional */ }
      return out;
    })
    .catch(function (e) {
      // Stale cache must never win the Binance-vs-Bybit race: when the caller
      // races sources (opts.noStaleCache) it falls back to cache only after
      // BOTH fail. Direct callers get cache only within the age cap.
      if (!(opts && opts.noStaleCache) && cached && cached.rows && cached.at && Date.now() - cached.at <= BINANCE_CACHE_MAX_AGE_MS) return cached.rows;
      var x = new Error(e.message || 'Load failed');
      x.notFound = /invalid symbol/i.test(e.message || '');
      throw x;
    });
}
function binanceTicker(symbol) {
  return fetchJSON('https://api.binance.com/api/v3/ticker/24hr?symbol=' + encodeURIComponent(symbol));
}
function bybitAllTickers() {
  // Same shape as Binance 24hr tickers (volatile.js mapping style).
  return fetchJSON('https://api.bybit.com/v5/market/tickers?category=spot', 8000).then(function (j) {
    var list = (j && j.result && j.result.list) || [];
    if (!list.length) throw new Error('Bybit tickers empty');
    return list.map(function (t) {
      return { symbol: t.symbol, lastPrice: t.lastPrice,
        priceChangePercent: (+t.price24hPcnt * 100), quoteVolume: t.turnover24h };
    });
  });
}
function binanceAllTickers() {
  return fetchJSON('https://api.binance.com/api/v3/ticker/24hr', 8000).then(function (arr) {
    if (!Array.isArray(arr) || !arr.length) throw new Error('Binance tickers empty');
    return arr;
  }).catch(function () { return bybitAllTickers(); }); // Binance blocked in some regions
}
function loadExchangeSymbols() {
  if (S.exchangeSymbols) return Promise.resolve(S.exchangeSymbols);
  if (S._exchPromise) return S._exchPromise;
  var cached = storage('mp_exch', null);
  if (cached && cached.list && cached.list.length && Date.now() - cached.at < 86400000) {
    S.exchangeSymbols = cached.list;
    return Promise.resolve(cached.list);
  }
  S._exchPromise = fetchJSON('https://api.binance.com/api/v3/exchangeInfo').then(function (j) {
    S.exchangeSymbols = (j.symbols || []).filter(function (s) { return s.status === 'TRADING' && s.isSpotTradingAllowed; })
      .map(function (s) { return s.symbol; });
    save('mp_exch', { at: Date.now(), list: S.exchangeSymbols });
    return S.exchangeSymbols;
  }).catch(function () { S._exchPromise = null; return []; });
  return S._exchPromise;
}
var QUOTE_SUFFIXES = ['USDT', 'FDUSD', 'USDC', 'USD', 'EUR', 'GBP', 'BTC', 'ETH', 'BRL', 'TRY'];
function pairBase(pair) {
  for (var i = 0; i < QUOTE_SUFFIXES.length; i++) {
    var q = QUOTE_SUFFIXES[i];
    if (pair.length > q.length && pair.slice(pair.length - q.length) === q) return pair.slice(0, pair.length - q.length);
  }
  return pair;
}
function findBinancePair(base) {
  base = String(base || '').toUpperCase();
  if (!base) return null;
  var pool = S.exchangeSymbols || [];
  var prefs = ['USDT', 'USDC', 'FDUSD', 'USD', 'EUR'];
  for (var i = 0; i < prefs.length; i++) {
    var cand = base + prefs[i];
    if (pool.indexOf(cand) >= 0) return cand;
  }
  for (var j = 0; j < pool.length; j++) if (pairBase(pool[j]) === base) return pool[j];
  return null;
}
function resolveCoinSymbolBase(qRaw) {
  var q = String(qRaw || '').trim().toLowerCase();
  if (!q) return null;
  if (CRYPTO_ALIASES[q]) return CRYPTO_ALIASES[q];
  var hit = null;
  CRYPTO_POPULAR.forEach(function (x) {
    if (hit) return;
    var name = x[1].toLowerCase(), base = x[0].replace(/USDT$/, '');
    if (name === q || name.split(' ')[0] === q || base.toLowerCase() === q) hit = base;
  });
  return hit;
}

function yahooParams(tf, symbol) {
  // Yahoo futures (GC=F, SI=F, CL=F…) return ZERO timestamps for short
  // intraday ranges (1d/5d) even while the market trades — verified live
  // 2027-01-01: GC=F 15m/5d = 0 candles, 15m/1mo = 2415. Wider ranges work.
  var fut = /=F$/.test(symbol || '');
  switch (tf) {
    case '1m': return { interval: '1m', range: fut ? '7d' : '5d' }; // 5d so the full last session (375 x 1m) is present even on weekends
    case '5m': return { interval: '5m', range: '1mo' };
    case '15m': return { interval: '15m', range: '1mo' };
    case '1h': return { interval: '60m', range: '1mo' };
    case '4h': return { interval: '60m', range: '3mo', resample: 4 };
    case '1w': return { interval: '1wk', range: '5y' };
    case '1M': return { interval: '1mo', range: '10y' };
    default: return { interval: '1d', range: '2y' };
  }
}
function proxyURLs(rawUrl) {
  var urls = [];
  if (S.settings.proxy) urls.push(S.settings.proxy.replace('{url}', encodeURIComponent(rawUrl)));
  if (rawUrl.indexOf('finance.yahoo.com/') >= 0) urls.push('/api/market?url=' + encodeURIComponent(rawUrl));
  urls.push(rawUrl);
  if (rawUrl.indexOf('query1.finance.yahoo.com') >= 0) urls.push(rawUrl.replace('query1.finance.yahoo.com', 'query2.finance.yahoo.com'));
  urls.push('https://api.allorigins.win/raw?url=' + encodeURIComponent(rawUrl));
  urls.push('https://api.cors.lol/?url=' + encodeURIComponent(rawUrl));
  urls.push('https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(rawUrl));
  urls.push('https://corsproxy.io/?url=' + encodeURIComponent(rawUrl));
  urls.push('https://proxy.corsfix.com/?' + rawUrl);
  urls.push('https://cors.eu.org/' + rawUrl);
  return urls;
}
/* Multi-source, best-first: direct origin routes (same-origin serverless
   proxy, Yahoo query1 + query2) race each other and the first valid payload
   wins. Public CORS proxies only fire if every direct route fails — they are
   a fallback, not a per-request fan-out. */
/* Top-N live-anchor comparison engine (top 10 sources).
   Fires every source in parallel, times each, applies the fastest valid
   result first, then matches/applies the second fastest for validation.
   Resolves as soon as fastest + second are both known (or all settle).
   Returns { fastest: {data,url,ms}, second: {data,url,ms}|null,
             settled: [{ok,data|err,url,ms}] } */
function fetchFastest(rawUrl, validate, msPer) {
  var urls = proxyURLs(rawUrl);
  var customProxy = S.settings.proxy ? S.settings.proxy.replace('{url}', encodeURIComponent(rawUrl)) : null;
  // Stage 1: native / same-origin routes. Stage 2: public CORS proxies only
  // when every direct route failed or returned an invalid payload — keeps
  // dead third-party proxies out of the normal path (no console/network noise).
  function isDirect(u) {
    return u === rawUrl || u === customProxy ||
      u.indexOf('/api/market?') === 0 ||
      u.indexOf('query1.finance.yahoo.com') >= 0 ||
      u.indexOf('query2.finance.yahoo.com') >= 0;
  }
  var direct = urls.filter(isDirect);
  var fallback = urls.filter(function (u) { return !isDirect(u); });
  if (!direct.length) { direct = fallback; fallback = []; }
  var settled = [];
  var fastest = null, second = null;
  return new Promise(function (resolve) {
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      resolve({ fastest: fastest, second: second, settled: settled });
    }
    function consider(res) {
      settled.push(res);
      if (res.ok && res.data != null && (!validate || validate(res.data))) {
        if (!fastest) {
          fastest = res;
          // Do not wait for a hanging route (8s) once a valid payload is in:
          // short grace for a second source to validate, then finish.
          setTimeout(finish, 400);
        } else if (!second) { second = res; finish(); }
      }
    }
    function fire(list) {
      return Promise.all(list.map(function (u) {
        var st = Date.now();
        return fetchTimeout(u, msPer || 10000).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (j) {
          consider({ ok: true, data: j, url: u, ms: Date.now() - st });
        }, function (e) {
          consider({ ok: false, err: e && e.message, url: u, ms: Date.now() - st });
        });
      }));
    }
    if (!direct.length) { finish(); return; }
    fire(direct).then(function () {
      if (fastest || !fallback.length) return finish();
      return fire(fallback).then(finish);
    });
  });
}
/* Backward-compatible: returns the fastest valid anchor's data. */
function normalizeSymbol(mode, raw) {
  var s = String(raw == null ? '' : raw).trim();
  if (!s) return s;
  if (mode === 'stock') {
    var up = s.toUpperCase();
    return resolveStockLocal(up) || INDEX_ALIASES[up] || RENAMED_TICKERS[up] || up;
  }
  if (mode === 'crypto') return s.toUpperCase().replace(/\s+/g, '');
  if (mode === 'mcom') {
    var mu = s.toUpperCase().replace(/\s+/g, ' ');
    return MCX_ALIASES[mu] || MCX_ALIASES[mu.replace(/\s+/g, '')] || mu;
  }
  return s;
}
function fetchFirstJSON(rawUrl, validate, msPer) {
  return fetchFastest(rawUrl, validate, msPer).then(function (r) {
    if (!r.fastest) {
      var errs = (r.settled || []).map(function (s) { return (s.err || s.url) + '(' + s.ms + 'ms)'; }).join(', ');
      throw new Error('All routes failed: ' + errs);
    }
    return r.fastest.data;
  });
}
/* Compare fastest vs second-fastest anchor: apply fastest, validate against
   second. Returns { match, diff, pct, fastestMs, secondMs }. Pass a compare
   fn to extract a scalar (e.g. last close) from each payload. */
function matchApply(fastest, second, compare) {
  var f = compare ? compare(fastest.data) : fastest.data;
  var s = compare ? compare(second.data) : second.data;
  var match = false, diff = null, pct = null;
  if (f != null && s != null && isFinite(f) && isFinite(s)) {
    diff = Math.abs(f - s);
    pct = f ? (diff / Math.abs(f) * 100) : null;
    match = pct == null ? false : pct <= 1; // within 1% = sources agree
  }
  return { match: match, diff: diff, pct: pct, fastestMs: fastest.ms, secondMs: second ? second.ms : null };
}
/* Extract last close price from a Yahoo chart payload for anchor matching. */
function lastClose(j) {
  try {
    var q = (j && j.chart && j.chart.result && j.chart.result[0]) || {};
    var c = (q.indicators && q.indicators.quote && q.indicators.quote[0]) || {};
    var close = c.close || [];
    return close.length ? close[close.length - 1] : null;
  } catch (e) { return null; }
}
function yahooChart(symbol, interval, range) {
  var key = 'mp_chart_' + symbol + '_' + interval + '_' + range;
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { cached = null; }
  if (cached && cached.result && Date.now() - cached.at < LIVE_CACHE_MS) return Promise.resolve(cached.result);
  var base = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) + '?events=div%2Csplit&interval=' + interval + '&range=' + range + '&includePrePost=true';
  return fetchFirstJSON(base, function (j) { return j && j.chart && j.chart.result && j.chart.result[0]; }, 8000)
    .then(function (j) {
      var result = j.chart.result[0];
      try {
        localStorage.setItem(key, JSON.stringify({ at: Date.now(), result: result }));
        var keys = [];
        for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf('mp_chart_') === 0) keys.push(k); }
        keys.sort(function(a,b){ try{return (JSON.parse(localStorage.getItem(a)||'{}').at||0)-(JSON.parse(localStorage.getItem(b)||'{}').at||0);}catch(e){return 0;} });
        while (keys.length > 24) localStorage.removeItem(keys.shift());
      } catch (e) { /* cache is optional */ }
      return result;
    })
    .catch(function (e) {
      var maxAge = (interval === '1d' || interval === '1wk' || interval === '1mo') ? 4*86400000 : 15*60000;
      if (cached && cached.result && cached.at && Date.now() - cached.at <= maxAge) { cached.result._staleCacheAt = cached.at; return cached.result; }
      var x = new Error('All stock data routes failed');
      x.cause = e;
      throw x;
    });
}
function parseYahoo(result) {
  var ts = result.timestamp || [];
  var q = (result.indicators && result.indicators.quote && result.indicators.quote[0]) || {};
  var candles = [];
  for (var i = 0; i < ts.length; i++) {
    var c = q.close ? q.close[i] : null;
    var o = q.open ? q.open[i] : null, h = q.high ? q.high[i] : null, l = q.low ? q.low[i] : null;
    // Yahoo sometimes returns a placeholder/forming row with O=H=L=0 (seen on
    // futures/MCX underlyings like GC=F/SI=F/CL=F). Keeping it would put a zero
    // low in the chart and blow up ATR, stops and targets — drop it instead.
    if ((c == null || !isFinite(c) || c <= 0) && i === ts.length - 1 && result.meta && isFinite(+result.meta.regularMarketPrice) && +result.meta.regularMarketPrice > 0 && o > 0 && h > 0 && l > 0) {
      // Yahoo daily rows for NSE stocks often carry close:null on the latest
      // session while O/H/L/volume + regularMarketPrice are present — using
      // the meta price keeps the 1D chart on the latest session instead of
      // silently ending one day early.
      c = +result.meta.regularMarketPrice;
    }
    if (c == null || !isFinite(c) || c <= 0) continue;
    if (o == null || h == null || l == null || !isFinite(o) || !isFinite(h) || !isFinite(l)) continue;
    if (o <= 0 || h <= 0 || l <= 0) continue;
    var hi = Math.max(h, c, o), lo = Math.min(l, c, o);
    if (!(hi > 0) || !(lo > 0)) continue;
    candles.push({ t: ts[i] * 1000, o: o, h: hi, l: lo, c: c, v: q.volume ? (q.volume[i] || 0) : 0 });
  }
  return candles;
}
/* TradingView scanner quote fallback (NSE/BSE/NASDAQ). Anonymous scanner quotes
   can be 15-min delayed ("delayed_streaming_900"), so stockData()/syncLiveQuote()
   prefer Yahoo's live exchange quote and only use TV when it is not delayed. */
var TV_INDEX_MAP = {
  '^NSEI': { market: 'india', ticker: 'NSE:NIFTY', label: 'NIFTY 50' },
  '^NSEBANK': { market: 'india', ticker: 'NSE:BANKNIFTY', label: 'BANK NIFTY' },
  '^BSESN': { market: 'india', ticker: 'BSE:SENSEX', label: 'SENSEX' },
  'NIFTY_FIN_SERVICE.NS': { market: 'india', ticker: 'NSE:CNXFINANCE', label: 'FIN NIFTY' }
};
function tvTickerFor(symbol) {
  var hit = STOCK_UNIVERSE.filter(function (x) { return x[0] === symbol; })[0];
  var exch = hit && /^(NASDAQ|NYSE)$/.test(hit[2] || '') ? hit[2] : 'NASDAQ';
  return exch + ':' + symbol;
}
function tvStockQuote(symbol) {
  var market = 'america';
  var ticker = '';
  var idxInfo = TV_INDEX_MAP[symbol];
  if (idxInfo) {
    market = idxInfo.market;
    ticker = idxInfo.ticker;
  } else if (symbol.indexOf('.NS') >= 0) {
    market = 'india'; ticker = 'NSE:' + symbol.replace('.NS', '').replace(/&/g, '_').replace(/-/g, '_');
  } else if (symbol.indexOf('.BO') >= 0) {
    market = 'india'; ticker = 'BSE:' + symbol.replace('.BO', '').replace(/&/g, '_').replace(/-/g, '_');
  } else if (symbol.indexOf(':') >= 0) {
    market = /^(NSE|BSE):/i.test(symbol) ? 'india' : 'america';
    ticker = symbol;
  } else if (/^[A-Z]{1,5}$/.test(symbol)) {
    market = 'america'; ticker = tvTickerFor(symbol);
  } else {
    return Promise.resolve(null);
  }
  var body = JSON.stringify({
    symbols: { tickers: [ticker], query: { types: [] } },
    columns: ['close', 'change', 'high', 'low', 'volume', 'name', 'update_mode']
  });
  var parse = function (j) {
    if (j && j.data && j.data.length && j.data[0].d && j.data[0].d[0] != null && isFinite(+j.data[0].d[0])) {
      var d = j.data[0].d;
      // Anonymous scanner quotes are often 15-min delayed ("delayed_streaming_900").
      // Never let a delayed TV quote overwrite a fresher real-time Yahoo quote.
      var mode = d[6] != null ? String(d[6]) : '';
      return { price: +d[0], change: d[1] != null ? +d[1] : null, high: d[2] != null ? +d[2] : null, low: d[3] != null ? +d[3] : null, vol: d[4] != null ? +d[4] : null, name: d[5] || (idxInfo && idxInfo.label) || null, exchange: ticker.split(':')[0], updateMode: mode, delayed: /^delayed/i.test(mode) };
    }
    return null;
  };
  var opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body };
  var sameOrigin = '/api/tv?market=' + encodeURIComponent(market);
  var direct = 'https://scanner.tradingview.com/' + market + '/scan';
  // Race relay vs direct instead of sequential fallback (1s cadence).
  var attempt = function (u) {
    return function () {
      return fetchTimeout(u, 2500, opts).then(function (r) { return r.json(); }).then(parse)
        .then(function (v) { if (!v) throw new Error('empty'); return v; });
    };
  };
  return raceFirst([attempt(sameOrigin), attempt(direct)]).catch(function () { return null; });
}
/* Previous session close from a Yahoo chart meta payload. regularMarketChangePercent
   is the live day change for every range; chartPreviousClose is only the close
   before the requested range, so it is the last-resort fallback. */
function yahooPrevClose(m, price) {
  if (!m) return null;
  if (price != null && isFinite(price) && price > 0) {
    var pct = m.regularMarketChangePercent;
    if (pct != null && isFinite(+pct) && +pct > -99.9) {
      var pc = price / (1 + (+pct) / 100);
      if (isFinite(pc) && pc > 0) return pc;
    }
  }
  // chartPreviousClose is the close before the requested RANGE (5d/1mo/2y
  // ago) — never use it as yesterday's close; unknown prevClose shows as —.
  if (m.previousClose != null && isFinite(+m.previousClose) && +m.previousClose > 0) return +m.previousClose;
  return null;
}
function yahooQuoteFromResult(result) {
  var m = result && result.meta;
  if (!m || m.regularMarketPrice == null || !isFinite(+m.regularMarketPrice) || +m.regularMarketPrice <= 0) return null;
  var price = +m.regularMarketPrice;
  return {
    price: price,
    time: m.regularMarketTime ? +m.regularMarketTime * 1000 : null,
    prevClose: yahooPrevClose(m, price),
    high: m.regularMarketDayHigh != null && isFinite(+m.regularMarketDayHigh) ? +m.regularMarketDayHigh : null,
    low: m.regularMarketDayLow != null && isFinite(+m.regularMarketDayLow) ? +m.regularMarketDayLow : null,
    source: 'Yahoo live'
  };
}
/* Lightweight real-time Yahoo quote (1-bar chart, ~1 KB) via the same-origin
   relay. Falls back to the existing multi-route chart fetch when the site is
   served statically without Pages Functions. */
function yahooQuote(symbol) {
  // Race query1 + query2 relays: whichever answers first fills this second,
  // so one slow host never leaves a gap in the 1s live sync.
  var hosts = ['query1', 'query2'];
  var attempts = hosts.map(function (h) {
    return function () {
      var raw = 'https://' + h + '.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol) + '?interval=1d&range=1d';
      return fetchJSON('/api/market?url=' + encodeURIComponent(raw), 2500).then(function (j) {
        var q = yahooQuoteFromResult(j && j.chart && j.chart.result && j.chart.result[0]);
        if (!q) throw new Error('empty quote');
        return q;
      });
    };
  });
  return raceFirst(attempts).catch(function () {
    return yahooChart(symbol, '1d', '1d').then(yahooQuoteFromResult).catch(function () { return null; });
  });
}
function stockData(symbol, tf) {
  var p = yahooParams(tf, symbol);
  var chartP = yahooChart(symbol, p.interval, p.range).then(function (res) {
    // Intraday history can come back empty (holiday/weekend windows, futures
    // range quirks): retry a wider range, then daily, instead of failing with
    // "Not enough candles" / "Symbol not found" for a symbol that exists.
    if (parseYahoo(res).length >= 30 || tf === '1d' || tf === '1w' || tf === '1M') return res;
    return yahooChart(symbol, p.interval, '1mo').then(function (res2) {
      if (parseYahoo(res2).length >= 2) { res2._tfNotice = 'Showing wider ' + tf.toUpperCase() + ' history (short window was empty).'; return res2; }
      return yahooChart(symbol, '1d', '2y').then(function (res3) {
        res3._tfNotice = tf.toUpperCase() + ' candles unavailable right now — showing 1D candles instead.';
        res3._tfFallback = '1d';
        return res3;
      });
    }).catch(function () { return res; });
  });
  return Promise.all([chartP, tvStockQuote(symbol)]).then(function (r) {
    var candles = parseYahoo(r[0]);
    if (p.resample) candles = resample(candles, p.resample);
    if (candles.length > 600) candles = candles.slice(candles.length - 600);
    var m = r[0].meta || {};
    var tv = r[1];
    // Only use TradingView as the live anchor when it is real-time (not delayed).
    // NSE/BSE scanner quotes are delayed_streaming_900, so for Nifty they freeze
    // at the previous close while Yahoo already carries the live exchange tick.
    var yahooPx = m.regularMarketPrice != null && isFinite(+m.regularMarketPrice) && +m.regularMarketPrice > 0 ? +m.regularMarketPrice : null;
    var tvLive = !!(tv && !tv.delayed && tv.price != null && isFinite(tv.price) && tv.price > 0 &&
      (yahooPx == null || Math.abs(tv.price - yahooPx) / yahooPx <= 0.05));
    if (tvLive) {
      m.price = tv.price;
      // Scanner carries no tick timestamp — never fabricate Date.now() as
      // exchange time (a Friday close would look live all weekend).
      m.liveTime = m.regularMarketTime ? m.regularMarketTime * 1000 : null;
      m.exchange = tv.exchange || m.fullExchangeName || m.exchangeName || m.exchange || '';
      if (tv.change != null && isFinite(tv.change)) m.prevClose = tv.price / (1 + tv.change / 100);
      if (tv.high != null && isFinite(tv.high)) m.tvHigh = tv.high;
      if (tv.low != null && isFinite(tv.low)) m.tvLow = tv.low;
    } else {
      m.price = m.regularMarketPrice != null && isFinite(+m.regularMarketPrice) && +m.regularMarketPrice > 0 ? +m.regularMarketPrice : null;
      // Yahoo regularMarketTime is Unix seconds — convert to milliseconds for patchLiveEdge
      m.liveTime = m.regularMarketTime ? m.regularMarketTime * 1000 : null;
      if (m.price != null) m.prevClose = yahooPrevClose(m, m.price);
      m.exchange = m.fullExchangeName || m.exchangeName || m.exchange || '';
      if (m.regularMarketDayHigh != null) m.tvHigh = +m.regularMarketDayHigh;
      if (m.regularMarketDayLow != null) m.tvLow = +m.regularMarketDayLow;
    }
    return {
      candles: candles,
      meta: {
        name: tv ? (tv.name || m.longName || m.shortName || symbol) : (m.longName || m.shortName || symbol),
        currency: symbol.charAt(0) === '^' ? '' : (({ INR: '₹', USD: '$', GBP: '£', EUR: '€', JPY: '¥', AUD: 'A$', CAD: 'C$' })[m.currency] || ''), // allowlist only: unknown remote currency never reaches HTML
        currencyCode: m.currency || null,
        price: m.price, prevClose: m.prevClose,
        liveTime: m.liveTime,
        high52: m.fiftyTwoWeekHigh, low52: m.fiftyTwoWeekLow,
        exchange: m.exchange,
        priceSource: tvLive ? 'TradingView' : 'Yahoo live',
        tfNotice: r[0]._tfNotice || (r[0]._staleCacheAt ? 'Showing cached candles from ' + new Date(r[0]._staleCacheAt).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' }) + ' IST — live fetch failed, treat levels as stale.' : null), tfFallback: r[0]._tfFallback || null
      }
    };
  });
}
function bybitInterval(tf) {
  return { '1m': '1', '5m': '5', '15m': '15', '1h': '60', '4h': '240', '1d': 'D', '1w': 'W', '1M': 'M' }[tf] || 'D';
}
function bybitKlines(symbol, tf) {
  return fetchJSON('https://api.bybit.com/v5/market/kline?category=spot&symbol=' + encodeURIComponent(symbol) + '&interval=' + bybitInterval(tf) + '&limit=1000').then(function (j) {
    if (!j || j.retCode !== 0 || !j.result || !j.result.list || !j.result.list.length) throw new Error('Bybit: unsupported symbol');
    return j.result.list.slice().reverse().map(function (k) { return { t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] || 0 }; });
  });
}
function bybitTicker(symbol, timeoutMs) {
  return fetchJSON('https://api.bybit.com/v5/market/tickers?category=spot&symbol=' + encodeURIComponent(symbol), timeoutMs || 6000).then(function (j) {
    if (!j || j.retCode !== 0 || !j.result || !j.result.list || !j.result.list.length) return null;
    var t = j.result.list[0];
    return { price: +t.lastPrice, time: j.time ? +j.time : null, prevClose: +t.prevPrice24h, high: +t.highPrice24h, low: +t.lowPrice24h, vol: +t.turnover24h };
  }).catch(function () { return null; });
}
function cryptoData(symbol, tf, onPrice) {
  var known = CRYPTO_POPULAR.filter(function (x) { return x[0] === symbol; })[0];
  function finish(candles, tick, source) {
    return {
      candles: candles,
      meta: {
        name: known ? known[1] : symbol.replace(/USDT$/, '') + ' / USDT', currency: '$',
        price: tick ? tick.price : null,
        prevClose: tick ? tick.prevClose : null,
        high52: tick ? tick.high : null, low52: tick ? tick.low : null,
        exchange: source + ' · 24h', vol: tick ? tick.vol : null, volBase: null,
        liveTime: null // candle open time is not a live tick; first WS/REST tick stamps it
      }
    };
  }
  var binance = function () {
    return binanceKlines(symbol, tf, 1000, { noStaleCache: true }).then(function (candles) {
      var last = candles[candles.length - 1];
      return finish(candles, { price: last ? last.c : null, prevClose: null, high: null, low: null, vol: null }, 'Binance');
    });
  };
  var bybit = function () {
    return bybitKlines(symbol, tf).then(function (candles) {
      var last = candles[candles.length - 1];
      return finish(candles, { price: last ? last.c : null, prevClose: null, high: null, low: null, vol: null }, 'Bybit');
    });
  };
  // multi-source: race both exchanges for candles, first valid payload wins.
  // Age-capped Binance cache is used ONLY if both live sources fail, and is
  // tagged stale so the UI never presents it as live.
  var p = raceFirst([binance, bybit], new Error('Crypto data unavailable for ' + symbol)).catch(function (err) {
    var c = cachedBinanceKlines(symbol, tf);
    if (!c) throw err;
    var lastC = c.rows[c.rows.length - 1];
    var out = finish(c.rows, { price: lastC ? lastC.c : null, prevClose: null, high: null, low: null, vol: null }, 'Binance cached');
    out.meta.staleCacheAt = c.at;
    out.meta.tfNotice = 'Showing cached candles from ' + new Date(c.at).toLocaleString('en-GB', { timeZone: 'Asia/Kolkata' }) + ' IST — live crypto sources failed, treat levels as stale.';
    return out;
  });
  // Binance/Bybit WebSocket: true sub-second exchange push. ONLY the symbol
  // on screen may own the socket — background loads (picks/compare/MTF/daily)
  // pass no onPrice and must never hijack the main stream.
  if (onPrice && S.mode === 'crypto' && S.symbol === symbol) wsConnect('crypto', symbol, onPrice);
  return p;
}
function coinGeckoSearchSymbol(q) {
  return fetchJSON('https://api.coingecko.com/api/v3/search?query=' + encodeURIComponent(q), 9000).then(function (j) {
    if (!j || !j.coins || !j.coins.length) return null;
    var c = j.coins[0];
    return c && c.symbol ? String(c.symbol).toUpperCase() : null;
  }).catch(function () { return null; });
}
function resolveStockLocal(qRaw) {
  var q = String(qRaw || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!q) return null;
  if (INDEX_ALIASES[q]) return INDEX_ALIASES[q];
  if (RENAMED_TICKERS[q]) return RENAMED_TICKERS[q];
  var i, e;
  for (i = 0; i < STOCK_UNIVERSE.length; i++) if (STOCK_UNIVERSE[i][0] === q) return q; // exact ticker incl. .NS / ^NSEI
  var base = q.replace(/\.(NS|BO|NSE|BSE)$/, '');
  for (i = 0; i < STOCK_UNIVERSE.length; i++) if (STOCK_UNIVERSE[i][0] === base) return base; // exact bare (AAPL, NVDA…)
  for (i = 0; i < STOCK_UNIVERSE.length; i++) if (STOCK_UNIVERSE[i][0] === base + '.NS') return base + '.NS'; // RELIANCE -> RELIANCE.NS
  for (i = 0; i < STOCK_UNIVERSE.length; i++) if (STOCK_UNIVERSE[i][0] === base + '.BO') return base + '.BO';
  for (i = 0; i < STOCK_UNIVERSE.length; i++) { e = STOCK_UNIVERSE[i]; if (e[1].toUpperCase() === q) return e[0]; } // exact company name
  for (i = 0; i < STOCK_UNIVERSE.length; i++) { e = STOCK_UNIVERSE[i]; if (e[1].toUpperCase().indexOf(q) === 0) return e[0]; } // name starts-with
  for (i = 0; i < STOCK_UNIVERSE.length; i++) { e = STOCK_UNIVERSE[i]; if (e[1].toUpperCase().indexOf(q) >= 0) return e[0]; } // name contains
  return null;
}
function yahooSearchSymbol(q) {
  var url = 'https://query1.finance.yahoo.com/v1/finance/search?q=' + encodeURIComponent(q) + '&quotesCount=8&newsCount=0';
  return fetchFirstJSON(url, function (j) { return j && j.quotes && j.quotes.length; }, 9000).then(function (j) {
    var quotes = j.quotes || [];
    var want = String(q).toUpperCase().replace(/[^A-Z0-9.\-^]/g, '');
    var qTokens = String(q).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    function rank(x) {
      var s = 0;
      if (x.symbol && x.symbol.toUpperCase() === want) s += 100;
      if (x.quoteType === 'EQUITY') s += 40;
      else if (x.quoteType === 'ETF') s += 20;
      else if (x.quoteType === 'INDEX') s += 10;
      else if (x.quoteType) s -= 20;
      if (x.exchange && /NSI|NSE|BOM|BSE/.test(x.exchange)) s += 5; // slight preference for Indian listings when ambiguous
      var nm = ((x.shortname || '') + ' ' + (x.longname || '')).toLowerCase();
      qTokens.forEach(function (t) { if (nm.indexOf(t) >= 0) s += 15; });
      return s;
    }
    quotes.sort(function (a, b) { return rank(b) - rank(a); });
    var top = quotes[0];
    if (!top || !top.symbol) return null;
    return {
      symbol: top.symbol, name: top.shortname || top.longname || top.symbol,
      all: quotes.map(function (x) { return x.symbol; }).filter(Boolean).slice(0, 4)
    };
  }).catch(function () { return null; });
}
/* ---------- live-edge helpers: keep the chart's right edge at "now" ---------- */
/* Normalise timeframe labels/aliases (legacy URLs used 60m/240m/D/W) so a
   link can never silently load daily candles under a 60M label. */
function normalizeTf(tf) {
  if (tf == null) return null;
  var raw = String(tf).trim();
  if (raw === '1M') return '1M';
  var map = { '1m': '1m', '5m': '5m', '15m': '15m', '30m': '15m', '1h': '1h', '60m': '1h', '4h': '4h', '240m': '4h', '1d': '1d', 'd': '1d', 'day': '1d', '1w': '1w', 'w': '1w', 'week': '1w', '1mo': '1M', 'month': '1M' };
  return map[raw.toLowerCase()] || null;
}
function tfMsFor(tf) {
  return { '1m': 60000, '5m': 300000, '15m': 900000, '1h': 3600000, '4h': 14400000, '1d': 86400000, '1w': 604800000, '1M': 28 * 86400000 }[tf] || null;
}
/* Extend the forming candle with the live tick, then bridge every missing
   interval (in the series' own cadence) up to the trusted reference time — so
   the chart's right edge always equals "now" and there is no 1-2 min gap.
   Nothing is ever fabricated: refTime is only trusted when it is recent
   (market open / live feed). A stale timestamp (market closed, dead feed)
   leaves the chart untouched. Bridging is capped at 20 intervals so a long
   outage never creates fake history. */
function patchLiveEdge(candles, price, refTime, tf) {
  if (!candles || !candles.length || price == null || !isFinite(price) || price <= 0) return candles;
  if (!refTime || !isFinite(refTime)) return candles;
  var now = Date.now();
  if (Math.abs(now - refTime) >= 600000) return candles; // 10 min max trust
  var ms = tfMsFor(tf);
  if (ms == null) return candles;
  var last = candles[candles.length - 1];
  // Defensive: never fold a live tick into a malformed last bar (bad O/H/L
  // from an upstream feed would otherwise poison ATR and every stop/target).
  if (!(last.o > 0) || !(last.h > 0) || !(last.l > 0) || last.h < last.l || last.h < last.c || last.l > last.c) {
    last.o = last.c > 0 ? last.c : price;
    last.h = Math.max(last.o, price);
    last.l = Math.min(last.o, price);
  }
  var gap = refTime - last.t;
  if (gap <= 0) {
    // last candle is current/future - just fold the live price into it
    if (price > last.h) last.h = price;
    if (price < last.l) last.l = price;
    last.c = price;
    return candles;
  }
  var k = Math.floor(gap / ms);
  if (k < 1) {
    // still inside the current interval - patch the forming candle
    if (price > last.h) last.h = price;
    if (price < last.l) last.l = price;
    last.c = price;
    return candles;
  }
  if (tf === '1M' || k > 20) return candles; // month cadence or long outage: never fabricate
  var t = last.t;
  for (var i = 1; i <= k; i++) {
    var nt = t + i * ms;
    var isFinal = (i === k);
    var cp = isFinal ? price : last.c;
    candles.push({ t: nt, o: last.c, h: Math.max(last.c, cp), l: Math.min(last.c, cp), c: cp, v: 0, synthetic: !isFinal });
    last = candles[candles.length - 1];
  }
  return candles;
}
/* First source to return a usable payload wins; empty/rejected sources are
   skipped. Used to race Binance vs Bybit (and any future pair). */
function raceFirst(fns, err) {
  return new Promise(function (resolve, reject) {
    var left = fns.length;
    if (!left) { reject(err || new Error('No sources')); return; }
    fns.forEach(function (fn) {
      Promise.resolve().then(fn).then(function (v) {
        if (v != null) { resolve(v); return; }
        if (--left === 0) reject(err || new Error('All sources returned empty'));
      }, function (e) {
        if (--left === 0) reject(e || err || new Error('All sources failed'));
      });
    });
  });
}
function loadCandles(mode, symbol, tf, opts) {
  var background = !!(opts && opts.background);
  var p = mode === 'crypto' ? cryptoData(symbol, tf, background ? null : function (price, time) {
    wsTick(price, time); // WebSocket push: re-renders quote + chart instantly
  }) : stockData(symbol, tf);
  if (mode !== 'mcom') return p.then(function (d) {
    // reference time we trust as "now": exchange quote time for stocks
    // (Yahoo regularMarketTime), wall-clock for 24/7 crypto/MCX feeds
    var wsSame = mode === 'crypto' && WS.mode === 'crypto' && WS.sym === wsSymbolFor(mode, symbol);
    var wsFresh = wsSame && WS.price != null && WS.time && Date.now() - WS.time < 5000;
    var refTime = mode === 'crypto' ? (wsFresh ? WS.time : (d.meta.price != null ? Date.now() : null))
      : d.meta.liveTime;
    patchLiveEdge(d.candles, d.meta.price, refTime, tf);
    // crypto: keep a Binance WS stream open so ticks push instantly
    // (faster than any poll - chart updates the millisecond a tick arrives).
    // Guard against a stale load finishing after the user switched symbols.
    if (mode === 'crypto') {
      if (!background && S.mode === 'crypto' && S.symbol === symbol) {
        wsConnect('crypto', symbol, function (price, time) {
          wsTick(price, time);
        });
      }
      if (WS.sym === symbol && WS.mode === 'crypto' && WS.price != null && WS.time && Date.now() - WS.time < 5000) {
        patchLiveEdge(d.candles, WS.price, WS.time, tf);
        d.meta.price = WS.price;
        d.meta.liveTime = WS.time;
        S.liveWs = { price: WS.price, time: WS.time };
      }
    }
    return d;
  });
  // history from the intl feed + live MCX tick from TradingView (multi-source),
  // then the live edge is pinned to the freshest tick so the chart never lags
  return Promise.all([p, fetchMcomQuote(symbol)]).then(function (r) {
    var d = anchorMcomToTv(applyMcomUnits(r[0], symbol), r[1]);
    // MCX initial load: pin the live edge to "now" ONLY when the session is
    // open and the quote is real-time. Weekend/delayed = no fabricated
    // candles, no LIVE badge — the last close stays visibly stale.
    var mcxLive = !!(r[1] && !r[1].delayed && mcxSessionOpen());
    d.meta.mcxLive = mcxLive;
    d.meta.mcxDelayed = !!(r[1] && r[1].delayed);
    if (mcxLive) { patchLiveEdge(d.candles, d.meta.price, Date.now(), tf); d.meta.liveTime = Date.now(); }
    else d.meta.liveTime = null; // unknown/closed exchange time = stale for alerts/TAKE
    return d;
  });
}
/* ---------- WebSocket live stream: sub-second crypto ticks (Binance + Bybit fallback) ---------- */
var WS = { sock: null, sym: null, mode: null, provider: null, price: null, time: 0, reconnect: 0, gen: 0, timer: null, onPrice: null, pingTimer: null, watchTimer: null, lastFrameAt: 0, badged: false };
function wsSymbolFor(mode, symbol) {
  if (mode === 'crypto' && symbol) return String(symbol).toUpperCase();
  return null;
}
function wsConnect(mode, symbol, onPrice, providerOverride) {
  if (typeof WebSocket === 'undefined') return function () {};
  if (mode !== 'crypto') { wsDisconnect(); return function () {}; }
  var symUpper = wsSymbolFor(mode, symbol);
  if (!symUpper) return function () {};
  if (WS.sock && WS.sym === symUpper && WS.mode === mode && !providerOverride) {
    WS.onPrice = onPrice || WS.onPrice;
    return function () {};
  }
  var prevReconnect = (WS.sym === symUpper && WS.mode === mode) ? WS.reconnect : 0;
  wsDisconnect();
  var gen = WS.gen;
  var provider = providerOverride || (prevReconnect % 2 === 1 ? 'bybit' : 'binance');
  WS.sym = symUpper; WS.mode = mode; WS.provider = provider; WS.onPrice = onPrice || null; WS.reconnect = prevReconnect;
  var url = provider === 'bybit'
    ? 'wss://stream.bybit.com/v5/public/spot'
    : 'wss://stream.binance.com:9443/ws/' + encodeURIComponent(symUpper.toLowerCase()) + '@ticker';
  try {
    var sock = new WebSocket(url);
    WS.sock = sock;
    sock.onopen = function () {
      if (gen !== WS.gen) { try { sock.close(); } catch (e) {} return; }
      // No LIVE badge and no reconnect reset on open: a socket that opens
      // but never ticks is not live. Both happen on the first valid tick.
      WS.lastFrameAt = Date.now(); WS.badged = false;
      if (provider === 'bybit') {
        try { sock.send(JSON.stringify({ op: 'subscribe', args: ['tickers.' + symUpper] })); } catch (e) {}
        // Bybit drops idle sockets (~30s): ping every 20s.
        WS.pingTimer = setInterval(function () {
          if (gen !== WS.gen) return;
          try { sock.send(JSON.stringify({ op: 'ping' })); } catch (e) {}
        }, 20000);
        if (WS.pingTimer && WS.pingTimer.unref) WS.pingTimer.unref();
      }
      // Watchdog: no frame for 45s = dead socket, force reconnect cycle.
      WS.watchTimer = setInterval(function () {
        if (gen !== WS.gen) return;
        if (Date.now() - (WS.lastFrameAt || 0) > 45000) { try { sock.close(); } catch (e) {} }
      }, 15000);
      if (WS.watchTimer && WS.watchTimer.unref) WS.watchTimer.unref();
    };
    sock.onmessage = function (ev) {
      if (gen !== WS.gen) return;
      WS.lastFrameAt = Date.now();
      WS.reconnect = 0; // reset on first real frame, not on open
      try {
        var j = JSON.parse(ev.data);
        var price = null, t = Date.now(), extras = null;
        if (provider === 'binance' && j.c != null) {
          price = +j.c;
          t = (j.E && isFinite(+j.E)) ? +j.E : Date.now();
          extras = {
            source: 'Binance WS',
            prevClose: j.o != null && isFinite(+j.o) ? +j.o : null,
            high: j.h != null && isFinite(+j.h) ? +j.h : null,
            low: j.l != null && isFinite(+j.l) ? +j.l : null,
            vol: j.q != null && isFinite(+j.q) ? +j.q : null
          };
        } else if (provider === 'bybit' && j.data && j.data.lastPrice != null) {
          price = +j.data.lastPrice;
          t = (j.ts && isFinite(+j.ts)) ? +j.ts : Date.now();
          extras = {
            source: 'Bybit WS',
            prevClose: j.data.prevPrice24h != null && isFinite(+j.data.prevPrice24h) ? +j.data.prevPrice24h : null,
            high: j.data.highPrice24h != null && isFinite(+j.data.highPrice24h) ? +j.data.highPrice24h : null,
            low: j.data.lowPrice24h != null && isFinite(+j.data.lowPrice24h) ? +j.data.lowPrice24h : null,
            vol: j.data.turnover24h != null && isFinite(+j.data.turnover24h) ? +j.data.turnover24h : null
          };
        }
        if (price != null && isFinite(price) && price > 0) {
          WS.price = price; WS.time = t;
          if (!WS.badged && !S.paused && S.mode === 'crypto' && S.symbol === symUpper) {
            WS.badged = true;
            setLiveBadge('LIVE · ' + (provider === 'bybit' ? 'BYBIT WS' : 'BINANCE WS'));
          }
          if (WS.onPrice) WS.onPrice(price, t, extras);
        }
      } catch (e) { /* ignore malformed frames */ }
    };
    sock.onerror = function () {
      try { sock.close(); } catch (e) {}
    };
    sock.onclose = function () {
      if (gen !== WS.gen) return;
      if (WS.pingTimer) { clearInterval(WS.pingTimer); WS.pingTimer = null; }
      if (WS.watchTimer) { clearInterval(WS.watchTimer); WS.watchTimer = null; }
      WS.sock = null; WS.badged = false;
      WS.reconnect++;
      var nextProvider = WS.provider === 'binance' ? 'bybit' : 'binance';
      var delay = Math.min(10000, 1000 * Math.pow(1.5, Math.min(5, WS.reconnect)));
      WS.timer = setTimeout(function () {
        if (gen !== WS.gen || S.mode !== 'crypto' || S.symbol !== symUpper) return;
        wsConnect('crypto', symUpper, WS.onPrice, nextProvider);
      }, delay);
    };
  } catch (e) {
    WS.sock = null;
  }
  return function () { wsDisconnect(); };
}
function wsDisconnect() {
  WS.gen = (WS.gen || 0) + 1;
  if (WS.timer) { clearTimeout(WS.timer); WS.timer = null; }
  if (WS.pingTimer) { clearInterval(WS.pingTimer); WS.pingTimer = null; }
  if (WS.watchTimer) { clearInterval(WS.watchTimer); WS.watchTimer = null; }
  WS.badged = false; WS.lastFrameAt = 0;
  if (WS.sock) { try { WS.sock.close(); } catch (e) {} WS.sock = null; }
  WS.sym = null; WS.mode = null; WS.provider = null; WS.price = null; WS.time = 0; WS.onPrice = null;
}
function marketBadgeText(mode, liveTime, exchange, symbol, nowMs) {
  var age = liveTime ? Math.max(0, Math.floor(((nowMs || Date.now()) - liveTime) / 1000)) : null;
  if (mode === 'stock' && age == null) return 'STALE · no exchange tick time';
  if (mode === 'stock' && age > 300 && marketSessionOpen('stock', symbol || S.symbol, nowMs) === false) return 'CLOSED · last tick ' + fmtHms(liveTime) + ' IST';
  if (mode === 'stock' && age != null && age > 25) return 'DELAYED · tick ' + age + 's old';
  return 'LIVE' + (exchange ? ' · ' + exchange : '');
}
function setLiveBadge(text) {
  var el = $('liveTxt');
  if (el) el.textContent = text;
}
/* Lightweight real-time tick update: patch the live forming candle + re-render
   quote, chart & throttled candle-prediction table without full rebuild cost. */
function runLiveRecompute() {
  if (S._loading || !S.candles || !S.candles.length) return;
  if (S._liveRecomputeTimer) { clearTimeout(S._liveRecomputeTimer); S._liveRecomputeTimer = null; }
  S._lastScoreRecompute = Date.now();
  S.ind = computeIndicators(S.candles);
  S.ai = getAiModel(S.candles, S.ind);
  S.scores = scoreAll(S.candles, S.ind, S.tf);
  S.chances = computeChances(S.candles, S.ind, S.scores, S.ai);
  S.tradePlan = buildTradePlan(S.candles, S.ind, S.scores, S.chances, S.ai);
  S.suggestions = makeSuggestions(S.candles, S.ind, S.scores, S.chances, S.tradePlan);
  renderScores(); renderChances(); renderSimpleView();
  try { if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(); } catch (e) {}
  try { if (S.meta && S.meta.price != null) checkPosition(S.meta.price); } catch (e) {}
  try { recordLocalPred(); refreshMtf(); } catch (e) {}
  // Keep plan panel live price/metrics in sync with ticks (doesn't overwrite manual inputs)
  if (typeof recalcPlan === 'function') { try { recalcPlan(); } catch (e) {} }
  // Refresh level distances from live price (lightweight; uses cached levelData when same key)
  if (typeof renderLevels === 'function') { try { renderLevels(); } catch (e) {} }
}
function applyLiveTick(price, time, extras) {
  if (S.paused) return; // Pause must freeze quote/chart/badge — WS ticks included
  if (S._loading || !S.candles || !S.candles.length) return;
  if (price == null || !isFinite(price) || price <= 0) return;
  if (S.mode === 'stock') {
    var refPx = (S.meta && S.meta.price) || (S.candles.length && S.candles[S.candles.length - 1].c);
    if (refPx > 0 && Math.abs(price - refPx) / refPx > 0.12) return; // bad/wrong-symbol tick: never patch candle or fire exits
  }
  // Unknown exchange time = stale: never fabricate Date.now() as tick time
  // (a timestamp-less quote would look fresh and could fire alerts/TAKE).
  // Sole exception: MCX session-verified real-time quote (extras.sessionVerified).
  var ts = (time && isFinite(time) && time > 0) ? time : null;
  if (ts == null) {
    if (extras && extras.sessionVerified) ts = Date.now();
    else {
      if (S.mode !== 'crypto') setLiveBadge(S.mode === 'mcom' ? 'STALE · MCX (no tick time)' : 'STALE · no exchange tick time');
      return;
    }
  }
  // Monotonic ticks only: parallel 1s quote races can resolve out of order;
  // an older tick must never overwrite a newer price / move lastTickAt back.
  if (S.lastTickAt && ts < S.lastTickAt) return;
  markFeedAlive(false);
  var tf = S.tf;
  var ms = tfMsFor(tf);
  var prevLen = S.candles.length;
  if (ms != null) {
    patchLiveEdge(S.candles, price, ts, tf);
    // Ensure forming candle always captures the exact tick even if ts is slightly ahead/behind
    var edge = S.candles[S.candles.length - 1];
    if (edge && ts >= edge.t && (ms == null || ts - edge.t < ms)) {
      edge.c = price;
      if (price > edge.h) edge.h = price;
      if (price < edge.l) edge.l = price;
    }
  }
  S.meta.price = price;
  S.meta.liveTime = ts;
  if (extras) {
    if (extras.prevClose != null && isFinite(extras.prevClose) && extras.prevClose > 0) S.meta.prevClose = extras.prevClose;
    if (extras.high != null && isFinite(extras.high)) S.meta.tvHigh = extras.high;
    if (extras.low != null && isFinite(extras.low)) S.meta.tvLow = extras.low;
    if (extras.source) {
      S.meta.liveSource = extras.source;
      // Header source must match the feed actually ticking (candle race may
      // have won on Bybit while the WS stream is Binance, or vice versa).
      if (S.mode === 'crypto') { S.meta.exchange = extras.source.replace(/\s*(WS|1s)$/, '') + ' · 24h'; S.meta.priceSource = extras.source; }
    }
  }
  S.lastUpdate = Date.now(); S.lastTickAt = ts;
  var rawSrc = extras && extras.source ? extras.source : '';
  var srcLabel = rawSrc ? 'LIVE · ' + rawSrc.toUpperCase() : 'LIVE';
  if (rawSrc === 'Yahoo live' && S.meta && S.meta.exchange) srcLabel = 'LIVE · ' + S.meta.exchange;
  if (S.mode === 'stock') srcLabel = marketBadgeText('stock', ts, S.meta && S.meta.exchange);
  setLiveBadge(srcLabel);
  var liveEl = $('liveTxt');
  if (liveEl) liveEl.title = rawSrc === 'Yahoo live' ? 'Real-time exchange quote via Yahoo Finance' : '';
  if ($('updatedAt')) {
    $('updatedAt').textContent = 'Synced ' + fmtIstHms(ts) + ' IST · ' + (rawSrc || 'live');
  }
  renderQuote();
  drawChart();
  // Verdict/card follow every tick (signature + 1.2s throttle inside
  // maybeRenderIntradayCard prevents DOM jank / button rebuilds).
  try { if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(); } catch (e) {}
  // Always recompute scores/chances/plan/suggestions on every live tick so the UI
  // stays consistent between 15s full polls (even when candles don't roll).
  // Throttled: only recompute if enough time has passed since the last recompute,
  // to avoid duplicate work when multiple ticks arrive in quick succession.
  var now = Date.now();
  var sinceRecompute = now - (S._lastScoreRecompute || 0);
  if (!S._lastScoreRecompute || sinceRecompute >= 600) {
    runLiveRecompute();
  } else if (!S._liveRecomputeTimer) {
    // Trailing recompute: a burst of ticks can skip the throttle above, so make
    // sure the final tick in the burst still refreshes suggestions/plan/levels.
    S._liveRecomputeTimer = setTimeout(function () {
      S._liveRecomputeTimer = null;
      if (!S.paused && !S._loading && S.candles && S.candles.length) runLiveRecompute();
    }, 600 - sinceRecompute);
  }
  // Exit checks run AFTER the plan recompute above (previously they used
  // the previous tick's plan, so flip alerts lagged or never fired on
  // sparse feeds). Trailing recompute re-checks via runLiveRecompute.
  try { checkPosition(price); } catch (e) {}
  try { if (typeof updateIntradayLive === 'function') updateIntradayLive(price); } catch (e) {}
  var candleRolled = S.candles.length !== prevLen;
  if (candleRolled) {
    // Recompute patterns on candle roll so patterns stay fresh
    var off = Math.max(0, S.candles.length - 50);
    S.patterns = detectPatterns(S.candles.slice(off), 14).map(function (p) { p.idx = p.idx + off; p.ago = S.candles.length - 1 - p.idx; return p; }).sort(function (a, b) { return b.idx - a.idx; });
    renderPatterns();
    renderLastCandles();
    S._lastLcTick = Date.now();
  } else if (!S._lastLcTick || Date.now() - S._lastLcTick >= 900) {
    S._lastLcTick = Date.now();
    renderLastCandles();
  }
}
function wsTick(price, time, extras) {
  // A tick for any symbol other than the one on screen is dropped outright —
  // background streams must never paint another coin's price on this chart.
  if (S.mode !== 'crypto' || !WS.sym || WS.sym !== S.symbol) return;
  S.liveWs = { price: price, time: time };
  applyLiveTick(price, time, extras || { source: WS.provider === 'bybit' ? 'Bybit WS' : 'Binance WS' });
}

/* ---------- news (Google News RSS via proxy, keyword sentiment) ---------- */
var POS_WORDS = ['surge', 'rally', 'jump', 'gain', 'rise', 'bullish', 'beat', 'record', 'profit', 'growth', 'soar', 'climb', 'upbeat', 'upgrade', 'buyback', 'dividend', 'approve', 'win', 'strong', 'boost'];
var NEG_WORDS = ['fall', 'drop', 'plunge', 'loss', 'selloff', 'bearish', 'miss', 'warning', 'slump', 'cut', 'downgrade', 'lawsuit', 'fraud', 'crash', 'decline', 'weak', 'risk', 'debt', 'fine', 'probe'];
function sentimentOf(text) {
  var t = ' ' + String(text).toLowerCase() + ' ';
  var p = 0, n = 0;
  POS_WORDS.forEach(function (w) { if (t.indexOf(w) >= 0) p++; });
  NEG_WORDS.forEach(function (w) { if (t.indexOf(w) >= 0) n++; });
  return p - n;
}
function loadNews(query) {
  // Own server route first (Google News RSS direct + GDELT fallback,
  // cached). Public CORS proxies died 2027-01-02 and caused
  // 'news and sentiment unavailable' — they are last resort only now.
  return fetchTimeout('/api/mp-news?q=' + encodeURIComponent(query), 14000)
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (!j || !j.ok || !j.items || !j.items.length) throw new Error((j && j.error) || 'news empty');
      S.newsSource = j.source || ''; S.newsSentimentApi = j.sentiment || null;
      return j.items;
    })
    .catch(function () { return loadNewsViaProxy(query); });
}
function loadNewsViaProxy(query) {
  var rss = 'https://news.google.com/rss/search?q=' + encodeURIComponent(query + ' stock OR crypto') + '&hl=en&gl=US&ceid=US:en';
  var urls = ['https://api.allorigins.win/raw?url=' + encodeURIComponent(rss), 'https://api.cors.lol/?url=' + encodeURIComponent(rss), 'https://api.codetabs.com/v1/proxy?quest=' + encodeURIComponent(rss)];
  if (S.settings.proxy) urls.unshift(S.settings.proxy.replace('{url}', encodeURIComponent(rss)));
  var i = 0;
  function attempt() {
    if (i >= urls.length) return Promise.reject(new Error('news unavailable'));
    return fetchTimeout(urls[i++], 12000).then(function (r) { return r.text(); }).then(function (xml) {
      var doc = new DOMParser().parseFromString(xml, 'text/xml');
      var items = doc.querySelectorAll('item');
      var out = [];
      for (var a = 0; a < Math.min(items.length, 14); a++) {
        var it = items[a];
        var src = it.querySelector('source');
        out.push({
          title: (it.querySelector('title') || {}).textContent || '',
          link: (it.querySelector('link') || {}).textContent || '#',
          date: (it.querySelector('pubDate') || {}).textContent || '',
          source: src ? src.textContent : '', sent: 0
        });
        out[a].sent = sentimentOf(out[a].title);
      }
      if (!out.length) throw new Error('no news');
      return out;
    }).catch(function () { return attempt(); });
  }
  return attempt();
}
/* ---------- charts (canvas, no libraries) ---------- */
function fitCanvas(cv) {
  var r = cv.getBoundingClientRect();
  var dpr = window.devicePixelRatio || 1;
  var w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(cv.clientHeight || r.height));
  if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx: ctx, w: w, h: h };
}
function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function drawChart() {
  var cv = $('chartCanvas'); if (!cv) return;
  if (!S.candles.length) { // clear stale pixels from the previous symbol
    try { var f0 = fitCanvas(cv); f0.ctx.clearRect(0, 0, f0.w, f0.h); } catch (e) {}
    return;
  }
  var fit = fitCanvas(cv), ctx = fit.ctx, W = fit.w, H = fit.h;
  var candles = S.candles, ind = S.ind;
  var total = candles.length;
  var end, start;
  if (S.viewCount === -1) {
    // Full session: whole latest session (India 09:15-15:30 + post-close),
    // never a fixed count that cuts the open or mixes previous days.
    var sess = fullSessionView(candles, S.mode, S.symbol, S.tf);
    start = sess.start; end = sess.end;
    var covEl = $('sessionCoverage');
    if (covEl) { var covTxt = sessionCoverageText(sess, S.tf); if (covEl.textContent !== covTxt) covEl.textContent = covTxt; }
  } else {
    end = S.viewEnd > total ? total : (S.viewEnd === -1 ? total : S.viewEnd);
    end = clamp(end, 10, total);
    var count = S.viewCount === 0 ? total : S.viewCount;
    start = clamp(end - count, 0, total - 1);
    var covEl2 = $('sessionCoverage');
    if (covEl2 && covEl2.textContent) covEl2.textContent = '';
  }
  var slice = candles.slice(start, end);
  if (slice.length < 2) return;
  var padR = 68, padL = 10, padT = 12, padB = 24;
  var volH = Math.round(H * 0.14), priceH = H - padT - padB - volH - 8;
  var plotW = W - padL - padR;
  var step = plotW / slice.length;
  var X = function (i) { return padL + step * i + step / 2; };

  var lo = Infinity, hi = -Infinity, vMax = 0;
  slice.forEach(function (c, k) {
    var gi = start + k;
    lo = Math.min(lo, c.l); hi = Math.max(hi, c.h); vMax = Math.max(vMax, c.v || 0);
    if ($('tgBB').checked) { if (ind.bb.up[gi] != null) { hi = Math.max(hi, ind.bb.up[gi]); lo = Math.min(lo, ind.bb.lo[gi]); } }
  });
  if (!isFinite(lo) || hi === lo) { hi = slice[slice.length - 1].c * 1.01; lo = hi * 0.98; }
  var pad = (hi - lo) * 0.07; hi += pad; lo -= pad;
  var Y = function (p) { return padT + (hi - p) / (hi - lo) * priceH; };

  ctx.clearRect(0, 0, W, H);
  ctx.font = '11px system-ui';
  var gridCol = cssVar('--line'), txCol = cssVar('--mu');
  // grid + price labels
  ctx.strokeStyle = gridCol; ctx.fillStyle = txCol; ctx.lineWidth = 1;
  for (var g = 0; g <= 5; g++) {
    var p = lo + (hi - lo) * g / 5, y = Y(p);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillText(fmtPrice(p), W - padR + 6, y + 4);
  }
  // date labels
  var dateEvery = Math.max(1, Math.floor(slice.length / 5));
  ctx.textAlign = 'center';
  for (var d = 0; d < slice.length; d += dateEvery) ctx.fillText(fmtTime(slice[d].t, S.tf), X(d), H - 7);
  ctx.textAlign = 'left';
  // volume
  var volBase = padT + priceH + 8;
  slice.forEach(function (c, i) {
    if (!vMax) return;
    var vh = (c.v || 0) / vMax * volH;
    ctx.fillStyle = c.c >= slice[Math.max(0, i - 1)].c ? 'rgba(22,199,132,.55)' : 'rgba(234,57,67,.55)';
    if (i === 0) ctx.fillStyle = c.c >= c.o ? 'rgba(22,199,132,.55)' : 'rgba(234,57,67,.55)';
    var bw = Math.max(1, step * 0.65);
    ctx.fillRect(X(i) - bw / 2, volBase + volH - vh, bw, vh);
  });
  ctx.strokeStyle = gridCol; ctx.beginPath(); ctx.moveTo(padL, volBase); ctx.lineTo(W - padR, volBase); ctx.stroke();

  function line(series, color, width, dash) {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = width || 1.4; ctx.setLineDash(dash || []);
    var started = false;
    for (var i = 0; i < slice.length; i++) {
      var v = series[start + i];
      if (v == null) { started = false; continue; }
      if (!started) { ctx.moveTo(X(i), Y(v)); started = true; } else ctx.lineTo(X(i), Y(v));
    }
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Bollinger fill
  if ($('tgBB').checked) {
    ctx.beginPath();
    var st = false;
    for (var b = 0; b < slice.length; b++) { var uv = ind.bb.up[start + b]; if (uv == null) continue; if (!st) { ctx.moveTo(X(b), Y(uv)); st = true; } else ctx.lineTo(X(b), Y(uv)); }
    for (var b2 = slice.length - 1; b2 >= 0; b2--) { var lv = ind.bb.lo[start + b2]; if (lv != null) ctx.lineTo(X(b2), Y(lv)); }
    ctx.closePath(); ctx.fillStyle = 'rgba(167,139,250,.10)'; ctx.fill();
    line(ind.bb.up, 'rgba(167,139,250,.8)', 1, [4, 4]);
    line(ind.bb.lo, 'rgba(167,139,250,.8)', 1, [4, 4]);
  }
  if (S.chartType === 'area' || S.chartType === 'line') {
    ctx.beginPath();
    slice.forEach(function (c, i) { if (i === 0) ctx.moveTo(X(i), Y(c.c)); else ctx.lineTo(X(i), Y(c.c)); });
    if (S.chartType === 'area') {
      var grad = ctx.createLinearGradient(0, padT, 0, padT + priceH);
      grad.addColorStop(0, 'rgba(34,211,238,.35)'); grad.addColorStop(1, 'rgba(34,211,238,.02)');
      ctx.lineTo(X(slice.length - 1), Y(slice[slice.length - 1].c)); ctx.lineTo(X(slice.length - 1), padT + priceH); ctx.lineTo(X(0), padT + priceH); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath(); slice.forEach(function (c, i) { if (i === 0) ctx.moveTo(X(i), Y(c.c)); else ctx.lineTo(X(i), Y(c.c)); });
    }
    ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1.8; ctx.stroke();
  } else {
    var cw = Math.max(1, step * 0.65);
    slice.forEach(function (c, i) {
      var up = c.c >= c.o;
      ctx.strokeStyle = up ? '#16c784' : '#ea3943'; ctx.fillStyle = up ? '#16c784' : '#ea3943';
      ctx.beginPath(); ctx.moveTo(X(i), Y(c.h)); ctx.lineTo(X(i), Y(c.l)); ctx.stroke();
      var y1 = Y(Math.max(c.o, c.c)), y2 = Y(Math.min(c.o, c.c));
      ctx.fillRect(X(i) - cw / 2, y1, cw, Math.max(1, y2 - y1));
    });
  }
  if ($('tgSMA').checked) { line(ind.sma20, '#f59e0b', 1.4); line(ind.sma50, '#fb7185', 1.4); line(ind.sma200, '#818cf8', 1.6); }
  if ($('tgEMA').checked) { line(ind.ema20, '#22d3ee', 1.5); line(ind.ema9, '#e879f9', 1.2); }
  if ($('tgVWAP').checked) line(ind.vwap, '#facc15', 1.4, [5, 4]);

  // key levels overlay (previous day / CPR / pivots)
  var lp = slice[slice.length - 1].c;
  var tgLv = $('tgLevels');
  if (tgLv && tgLv.checked && S.levelData && S.levelData.key === levelKey()) {
    var lvCand = keyLevelLines(S.levelData).filter(function (l) { return l.price > lo && l.price < hi; });
    lvCand.sort(function (a, b) { return Math.abs(a.price - lp) - Math.abs(b.price - lp); });
    lvCand = lvCand.slice(0, 6);
    var usedLblY = [];
    ctx.save();
    ctx.font = '10px system-ui';
    lvCand.forEach(function (l) {
      var y = Y(l.price);
      if (y < padT + 5 || y > padT + priceH - 3) return;
      ctx.strokeStyle = l.color; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      var lab = l.label + ' ' + fmtPrice(l.price);
      var ly2 = y - 5;
      var clash = usedLblY.some(function (uy) { return Math.abs(uy - ly2) < 11; });
      if (!clash && ly2 > padT + 8) {
        usedLblY.push(ly2);
        var tw = ctx.measureText(lab).width;
        ctx.fillStyle = cssVar('--panel') || '#0d1424';
        ctx.globalAlpha = 0.78;
        ctx.fillRect(padL + 2, ly2 - 9, tw + 8, 12);
        ctx.globalAlpha = 1;
        ctx.fillStyle = l.color;
        ctx.fillText(lab, padL + 6, ly2);
      }
    });
    ctx.restore();
    ctx.font = '11px system-ui';
  }

  // last price dashed + tag
  var ly = Y(lp);
  var dayUp = slice[slice.length - 1].c >= slice[slice.length - 1].o;
  ctx.setLineDash([5, 4]); ctx.strokeStyle = dayUp ? '#16c784' : '#ea3943'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(padL, ly); ctx.lineTo(W - padR, ly); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = dayUp ? '#16c784' : '#ea3943';
  var tag = fmtPrice(lp);
  ctx.fillRect(W - padR + 2, ly - 9, padR - 4, 18);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillText(tag, W - padR + 6, ly + 4);
  ctx.font = '11px system-ui';

  // hover crosshair
  if (S.hoverIdx >= start && S.hoverIdx < end) {
    var hi2 = S.hoverIdx - start;
    ctx.strokeStyle = cssVar('--mu'); ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(X(hi2), padT); ctx.lineTo(X(hi2), padT + priceH); ctx.stroke(); ctx.setLineDash([]);
  }
  S._view = { start: start, end: end };
}
function sparkSVG(values, up) {
  if (!values || values.length < 2) return '';
  var w = 110, h = 34, min = Math.min.apply(null, values), max = Math.max.apply(null, values), rg = (max - min) || 1;
  var pts = values.map(function (v, i) { return (i / (values.length - 1) * w).toFixed(1) + ',' + (h - 3 - (v - min) / rg * (h - 6)).toFixed(1); }).join(' ');
  return '<svg class="spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><polyline points="' + pts + '" fill="none" stroke="' + (up ? '#16c784' : '#ea3943') + '" stroke-width="1.6"/></svg>';
}
function drawMultiLine(cv, series, opts) {
  if (!cv || !series.length) return;
  var fit = fitCanvas(cv), ctx = fit.ctx, W = fit.w, H = fit.h;
  var min = Infinity, max = -Infinity, maxLen = 0;
  series.forEach(function (s) { s.data.forEach(function (v) { if (v != null) { min = Math.min(min, v); max = Math.max(max, v); } }); maxLen = Math.max(maxLen, s.data.length); });
  if (!isFinite(min) || max === min) { max = min + 1; }
  var pad = (max - min) * 0.08; max += pad; min -= pad;
  var padR = 62, padL = 10, padT = 10, padB = 20, plotW = W - padL - padR, plotH = H - padT - padB;
  ctx.clearRect(0, 0, W, H); ctx.font = '11px system-ui';
  ctx.strokeStyle = cssVar('--line'); ctx.fillStyle = cssVar('--mu');
  for (var g = 0; g <= 4; g++) {
    var v = min + (max - min) * g / 4, y = padT + (max - v) / (max - min) * plotH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillText((opts && opts.fmt ? opts.fmt(v) : v.toFixed(1)), W - padR + 6, y + 4);
  }
  series.forEach(function (s) {
    ctx.beginPath(); ctx.strokeStyle = s.color; ctx.lineWidth = 1.8;
    var started = false;
    s.data.forEach(function (v, i) {
      if (v == null) { started = false; return; }
      var x = padL + (maxLen <= 1 ? 0 : i / (maxLen - 1) * plotW), y = padT + (max - v) / (max - min) * plotH;
      if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
}
/* ---------- UI render ---------- */
function toast(msg) {
  var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  $('toastBox').appendChild(t);
  setTimeout(function () { t.remove(); }, 4200);
}
function scoreColor(s) { return s >= 25 ? '#16c784' : s <= -25 ? '#ea3943' : '#f0b90b'; }
/* CSS-var twin for text: follows the theme tokens above, whose light-mode
   values are darkened so small score text still meets 4.5:1. */
function scoreColorVar(s) { return s >= 25 ? 'var(--ok)' : s <= -25 ? 'var(--bad)' : 'var(--warn)'; }
function badgeHTML(score) {
  var cls = score >= 60 ? 'sb' : score >= 25 ? 'b' : score > -25 ? 'n' : score > -60 ? 's' : 'ss';
  var lab = score >= 60 ? 'STRONG BUY' : score >= 25 ? 'BUY' : score > -25 ? 'NEUTRAL' : score > -60 ? 'SELL' : 'STRONG SELL';
  return '<span class="badge ' + cls + '">' + lab + '</span>';
}
function renderQuote() {
  var m = S.meta, c = last(S.candles);
  if (!c) return;
  var cur = m.currency || '';
  var price = m.price != null ? m.price : c.c;
  var prevClose = m.prevClose != null ? m.prevClose : (S.candles.length > 1 ? S.candles[S.candles.length - 2].c : c.o);
  var chg = prevClose ? (price - prevClose) / prevClose * 100 : null;
  $('symTitle').textContent = S.mode === 'crypto' ? S.symbol.replace('USDT', '') + ' / USDT' : S.mode === 'mcom' ? mcomName(S.symbol) : S.symbol;
  $('symName').textContent = (m.name || S.symbol) + (m.exchange ? ' · ' + m.exchange : '') + ' · ' + S.tf.toUpperCase();
  $('symPrice').innerHTML = esc(fmtPrice(price, cur)) + inrTag(price, cur);
  $('symChange').innerHTML = chg == null ? '' : '<span class="' + (chg >= 0 ? 'up' : 'dn') + '">' + (chg >= 0 ? '▲' : '▼') + ' ' + fmtPct(chg, true) + '</span>';
  var items = [];
  if (S.usdInr && cur !== '₹') items.push(['USD/INR', '₹' + S.usdInr.toFixed(2)]);
  if (S.mode === 'mcom' && m.mcxUnit) { // only for symbols actually mapped to an MCX contract
    if (m.mcxUnit) items.push(['MCX unit', m.mcxUnit]);
    if (m.tvHigh != null && m.tvLow != null) items.push(['Day Range', fmtPrice(m.tvLow) + ' – ' + fmtPrice(m.tvHigh)]);
    if (m.intlUsd != null) items.push(['Intl ref', fmtPrice(m.intlUsd, '$')]);
    if (S.usdInr) items.push(['USD/INR', '₹' + S.usdInr.toFixed(2)]);
    if (m.src) items.push(['Price source', m.src]);
  }
  if (m.high52 != null && (S.mode === 'stock' || S.mode === 'mcom')) items.push(['52W High', fmtPriceInr(m.high52, cur)], ['52W Low', fmtPriceInr(m.low52, cur)]);
  if (m.vol != null) items.push(['24h Vol (USDT)', fmtNum(m.vol)]);
  items.push(['Last candle vol', fmtNum(c.v)]);
  if ((S.mode === 'stock' || S.mode === 'mcom') && m.high52 != null && m.low52 != null && m.high52 > m.low52) {
    items.push(['In 52W range', ((price - m.low52) / (m.high52 - m.low52) * 100).toFixed(0) + '%']);
  }
  $('symMeta').innerHTML = items.map(function (x) { return '<span class="mi">' + esc(x[0]) + '<b>' + x[1] + '</b></span>'; }).join('');
  checkAlerts(price);
}
function renderScores() {
  var sc = S.scores; if (!sc) return;
  var arcLen = 283, arc = $('gaugeArc');
  arc.style.stroke = scoreColor(sc.overall);
  arc.style.strokeDashoffset = String(arcLen - clamp((sc.overall + 100) / 200, 0, 1) * arcLen);
  $('gaugeScore').textContent = (sc.overall > 0 ? '+' : '') + sc.overall;
  $('gaugeScore').style.color = scoreColorVar(sc.overall);
  $('gaugeVerdict').textContent = verdict(sc.overall);
  function hz(idScore, idWhy, h) {
    var el = $(idScore); el.textContent = (h.score > 0 ? '+' : '') + h.score; el.style.color = scoreColorVar(h.score);
    $(idWhy).textContent = verdict(h.score).replace(' bias', ''); $(idWhy).style.color = scoreColorVar(h.score);
  }
  hz('hzIntra', 'hzIntraWhy', sc.intra); hz('hzSwing', 'hzSwingWhy', sc.swing); hz('hzLong', 'hzLongWhy', sc.long);
  var all = sc.factors.slice().sort(function (a, b) { return Math.abs(b.pts) - Math.abs(a.pts); });
  var html = all.map(function (f) {
    var cls = f.pts > 0 ? 'pos' : f.pts < 0 ? 'neg' : 'zero';
    var horizonLab = f.h === 'intra' ? 'Intraday' : f.h === 'swing' ? 'Swing' : 'Long-term';
    return '<li><span>' + (f.pts > 0 ? '🟢' : f.pts < 0 ? '🔴' : '⚪') + '</span><span><b>' + esc(f.label) + '</b> <small class="muted">[' + horizonLab + '] ' + esc(f.detail) + '</small></span><span class="pts ' + cls + '">' + (f.pts > 0 ? '+' : '') + f.pts + '</span></li>';
  }).join('');
  if (sc.adxNote) html += '<li><span>🧭</span><span><b>Trend strength:</b> <small class="muted">' + esc(sc.adxNote) + ' · Confidence: ' + esc(sc.confidence) + '</small></span></li>';
  $('reasonsList').innerHTML = html || '<li class="muted">Not enough data for scoring on this timeframe.</li>';
}
function renderIndicators() {
  var ind = S.ind, cur = S.meta.currency || '';
  var rsi = last(ind.rsi), macdV = last(ind.macd.line), sigV = last(ind.macd.signal), histV = last(ind.macd.hist);
  var k = last(ind.stoch.k), d = last(ind.stoch.d), atr = last(ind.atr), adx = last(ind.adx);
  var pct = last(ind.bb.pctB), bw = last(ind.bb.width);
  var close = last(ind.closes);
  function meter(p) { return '<div class="meter"><i style="width:' + clamp(p, 0, 100) + '%"></i></div>'; }
  var cells = [];
  if (rsi != null) cells.push(['RSI (14)', rsi.toFixed(1), rsi > 70 ? '<span class="dn">Overbought</span>' : rsi < 30 ? '<span class="up">Oversold</span>' : rsi > 50 ? '<span class="up">Bullish momentum</span>' : '<span class="dn">Bearish momentum</span>', meter(rsi)]);
  if (macdV != null) cells.push(['MACD', macdV.toFixed(4), (macdV > sigV ? '<span class="up">Above signal</span>' : '<span class="dn">Below signal</span>') + ' · hist ' + histV.toFixed(4), '']);
  if (k != null) cells.push(['Stochastic %K', k.toFixed(1), '%D ' + (d != null ? d.toFixed(1) : '—'), meter(k)]);
  if (atr != null) cells.push(['ATR (14)', fmtPriceInr(atr, cur), (close ? (atr / close * 100).toFixed(2) + '% of price' : ''), '']);
  if (pct != null) cells.push(['Bollinger %B', pct.toFixed(2), 'Width ' + bw.toFixed(1) + '%', meter(pct * 100)]);
  if (adx != null) cells.push(['ADX (14)', adx.toFixed(1), adx >= 25 ? '<span class="up">Strong trend</span>' : '<span class="muted">Weak / choppy</span>', meter(adx * 2)]);
  if (last(ind.sma50) != null) cells.push(['SMA 50', fmtPriceInr(last(ind.sma50), cur), close > last(ind.sma50) ? '<span class="up">Price above</span>' : '<span class="dn">Price below</span>', '']);
  if (last(ind.sma200) != null) cells.push(['SMA 200', fmtPriceInr(last(ind.sma200), cur), close > last(ind.sma200) ? '<span class="up">Price above</span>' : '<span class="dn">Price below</span>', '']);
  $('indicatorGrid').innerHTML = cells.map(function (c) { return '<div class="ind"><small>' + c[0] + '</small><b>' + c[1] + '</b><span>' + c[2] + '</span>' + c[3] + '</div>'; }).join('') || '<span class="muted">—</span>';
  var closes = ind.closes, rets = [];
  for (var i = 1; i < closes.length; i++) if (closes[i - 1] > 0) rets.push(Math.log(closes[i] / closes[i - 1]));
  var vol30 = rets.length > 30 ? std(rets.slice(-30)) * Math.sqrt(30) * 100 : null;
  var peak = -Infinity, maxDD = 0;
  closes.forEach(function (v) { if (v > peak) peak = v; if (peak > 0) maxDD = Math.min(maxDD, (v - peak) / peak * 100); });
  var hiAll = Math.max.apply(null, S.candles.map(function (c) { return c.h; })), loAll = Math.min.apply(null, S.candles.map(function (c) { return c.l; }));
  var stats = [];
  if (vol30 != null) stats.push(['Volatility ~30d', vol30.toFixed(1) + '%']);
  stats.push(['Max drawdown (loaded)', maxDD.toFixed(1) + '%']);
  stats.push(['Range position', hiAll > loAll ? ((close - loAll) / (hiAll - loAll) * 100).toFixed(0) + '% of high' : '—']);
  stats.push(['Candles loaded', String(S.candles.length)]);
  $('statGrid').innerHTML = stats.map(function (c) { return '<div class="ind"><small>' + c[0] + '</small><b>' + c[1] + '</b></div>'; }).join('');
}
function renderPatterns() {
  var pats = S.patterns;
  if (!pats.length) { $('patternList').innerHTML = '<span class="muted">No classic patterns detected in the last 50 candles.</span>'; return; }
  $('patternList').innerHTML = pats.map(function (p) {
    var cls = p.dir === 'bullish' ? 'bull' : p.dir === 'bearish' ? 'bear' : '';
    var dirLab = p.dir === 'bullish' ? '<span class="dir u">BULLISH ▲</span>' : p.dir === 'bearish' ? '<span class="dir d">BEARISH ▼</span>' : '<span class="dir">NEUTRAL</span>';
    var when = p.ago === 0 ? 'latest candle · ' + fmtTime(p.t, S.tf) : p.ago + ' candles ago · ' + fmtTime(p.t, S.tf);
    return '<div class="pat ' + cls + '"><span>' + (p.dir === 'bullish' ? '🟢' : p.dir === 'bearish' ? '🔴' : '⚪') + '</span><span><b>' + esc(p.name) + '</b><br><small>' + esc(p.desc) + ' · ' + when + '</small></span>' + dirLab + '</div>';
  }).join('');
}

/* Last CLOSED candle index: predictions must train/score/predict from closed
   candles only. The forming candle's partial OHLC/volume is a different
   distribution from the closed candles the model learned on, and using its
   provisional close as a label contaminates accuracy/calibration. */
function lastClosedIdx(candles, tf) {
  if (!candles || !candles.length) return -1;
  var n = candles.length;
  try {
    if (n > 1 && tf && candleCloseTime(candles[n - 1].t, tf) > Date.now()) return n - 2;
  } catch (e) {}
  return n - 1;
}
/* ---------- AI prediction model (previous → current → upcoming) ----------
   A small machine-learning model trained in the browser on this symbol's own
   candle history and validated honestly before it touches a live forecast.

   Pipeline:
   1. Previous data  → features at candle i use ONLY candles/indicators <= i.
   2. Labels          → next candle(s) close higher/lower + ATR-normalised
                        absolute move (expected swing).
   3. Walk-forward    → expanding-window folds (train past, test future) with a
                        purge gap of h bars between train and test so labels
                        never overlap the test window. Standardisation, L2
                        logistic regression (direction) and ridge regression
                        (expected swing) are refit inside every fold.
   4. Calibration     → fixed conservative temperature scaling (0.25) shrinks
                        raw logits toward 50/50; no parameter is fitted on the
                        evaluation fold, so displayed odds stay modest.
   5. Skill gate      → an edge only counts as proven with meaningful Brier
                        skill, AUC and accuracy above baseline. Unproven models
                        are shrunk toward the empirical up-rate so noisy signals
                        follow the longer-run drift; proven edges keep more of
                        their own signal, with modest confidence.
   6. Current candle  → the live forming candle's latest price/indicators are
                        fed through the final model retrained on all history.

   Pure JS, no external dependencies (CSP-safe). Out-of-sample fold predictions
   are reused for the last-candles table (no lookahead). */
var AI_FEATURE_NAMES = [
  'ret1', 'ret3', 'ret5', 'ret10', 'ret20',
  'ret1Atr', 'ret5Atr', 'ret20Atr',
  'closeVsSma20', 'closeVsSma50', 'closeVsSma200', 'ema9Vs20',
  'rsi', 'rsiSlope3', 'rsiLow', 'rsiHigh',
  'macdHist', 'stoch', 'bbPct', 'bbExt',
  'adx', 'atrPct', 'atrRegime', 'volRatio', 'obvSlope',
  'bodySigned', 'closeLocation', 'wickReject', 'streak',
  'distHigh20', 'distLow20', 'rangePos', 'vwapDist',
  'hourSin', 'hourCos', 'dowSin', 'dowCos',
  'patternSignal', 'volumeTrend', 'macdSlope', 'adxSlope'
];
var AI_L2 = 0.4;
var AI_EPOCHS = 120;
var AI_REG_L2 = 1.2;

function aiAt(arr, i) { var v = arr && arr[i]; return v != null && isFinite(v) ? v : null; }
function aiClip(v, lo, hi) { return v == null || !isFinite(v) ? 0 : clamp(v, lo, hi); }
function aiLiveVolumeMultiplier(candles, tf) {
  if (!candles || !candles.length || !tf) return 1;
  var c = candles[candles.length - 1];
  if (!c || !(c.t > 0)) return 1;
  var dur = Math.max(1000, candleCloseTime(c.t, tf) - c.t);
  var elapsed = Date.now() - c.t;
  if (!(elapsed > 0) || elapsed >= dur) return 1;
  var frac = elapsed / dur;
  if (frac < 0.05) frac = 0.05;
  if (frac > 0.95) return 1;
  return Math.min(10, 1 / frac); // project partial volume to full-candle pace
}
function aiBuildPatternMap(candles) {
  var map = {};
  if (!candles || candles.length < 3) return map;
  var pats = detectPatterns(candles, candles.length * 4 + 32);
  pats.forEach(function (p) {
    var rec = map[p.idx] || (map[p.idx] = { score: 0, name: '', dir: p.dir });
    if (p.dir === 'bullish') rec.score += 1;
    else if (p.dir === 'bearish') rec.score -= 1;
    if (!rec.name || (rec.dir === 'neutral' && p.dir !== 'neutral')) { rec.name = p.name; rec.dir = p.dir; }
  });
  return map;
}
function aiRecentPatternMap(candles) {
  var map = {};
  if (!candles || candles.length < 3) return map;
  var off = Math.max(0, candles.length - 12);
  var part = candles.slice(off);
  var pats = detectPatterns(part, 200);
  pats.forEach(function (p) {
    var idx = p.idx + off;
    var rec = map[idx] || (map[idx] = { score: 0, name: '', dir: p.dir });
    if (p.dir === 'bullish') rec.score += 1;
    else if (p.dir === 'bearish') rec.score -= 1;
    if (!rec.name || (rec.dir === 'neutral' && p.dir !== 'neutral')) { rec.name = p.name; rec.dir = p.dir; }
  });
  return map;
}
function aiFeatureAt(candles, ind, i, patMap, volMult) {
  var c = candles[i];
  if (!c || !(c.c > 0)) return null;
  function logRet(k) { var p = candles[i - k]; return p && p.c > 0 ? Math.log(c.c / p.c) : 0; }
  var atr = aiAt(ind.atr, i);
  var atrPct = atr != null && atr > 0 ? atr / c.c : Math.max((c.h - c.l) / c.c, 0.004);
  function normAtr(v) { return aiClip(v / atrPct, -4, 4); }
  function vsMa(arr) { var v = aiAt(arr, i); return v != null && v > 0 ? aiClip(Math.log(c.c / v), -0.35, 0.35) : null; }
  var s20 = vsMa(ind.sma20), s50 = vsMa(ind.sma50), s200 = vsMa(ind.sma200);
  if (s20 == null) s20 = 0;
  if (s50 == null) s50 = s20;
  if (s200 == null) s200 = s50;
  var e9 = aiAt(ind.ema9, i), e20 = aiAt(ind.ema20, i);
  var emaCross = (e9 != null && e20 != null && e9 > 0 && e20 > 0) ? aiClip(Math.log(e9 / e20), -0.2, 0.2) : 0;
  var rsi = aiAt(ind.rsi, i), rsi3 = i >= 3 ? aiAt(ind.rsi, i - 3) : null;
  var rsiC = rsi != null ? aiClip((rsi - 50) / 50, -1, 1) : 0;
  var hist = aiAt(ind.macd && ind.macd.hist, i);
  var histC = hist != null ? aiClip(hist / c.c, -0.05, 0.05) : 0;
  var stochK = aiAt(ind.stoch && ind.stoch.k, i);
  var pctB = aiAt(ind.bb && ind.bb.pctB, i);
  var bbC = pctB != null ? aiClip(pctB - 0.5, -1, 1) : 0;
  var bbExt = pctB != null && Math.abs(pctB - 0.5) > 0.35 ? Math.sign(pctB - 0.5) * 0.5 : 0;
  var vSum = 0, vCnt = 0;
  for (var vk = Math.max(0, i - 20); vk < i; vk++) if (candles[vk].v > 0) { vSum += candles[vk].v; vCnt++; }
  var avgVol = vCnt > 0 ? vSum / vCnt : 0;
  // For the live forming candle, raw cumulative volume is partial. Project it
  // to full-candle pace so volume features match the training distribution.
  var liveMult = (i === candles.length - 1 && volMult > 1) ? volMult : 1;
  var effVol = (c.v > 0 ? c.v : 0) * liveMult;
  var volLog = (avgVol > 0 && effVol > 0) ? aiClip(Math.log(effVol / avgVol), -1.6, 1.6) : 0;
  var obvNow = aiAt(ind.obv, i), obvPrev = i >= 10 ? aiAt(ind.obv, i - 10) : null;
  if (liveMult > 1 && obvNow != null && c.v > 0 && i > 0) {
    var obvDir = c.c > candles[i - 1].c ? 1 : c.c < candles[i - 1].c ? -1 : 0;
    obvNow += obvDir * (effVol - c.v);
  }
  var obvSlope = (obvNow != null && obvPrev != null && avgVol > 0) ? aiClip((obvNow - obvPrev) / (avgVol * 10), -2, 2) : 0;
  var aSum = 0, aCnt = 0;
  for (var ak = Math.max(14, i - 50); ak <= i; ak++) { var av = aiAt(ind.atr, ak); if (av != null && av > 0) { aSum += av; aCnt++; } }
  var atrAvg = aCnt > 0 ? aSum / aCnt : atr;
  var atrRegime = (atrAvg != null && atrAvg > 0 && atr != null && atr > 0) ? aiClip(Math.log(atr / atrAvg), -1, 1) : 0;
  var range = c.h - c.l;
  var upWick = c.h - Math.max(c.o, c.c), loWick = Math.min(c.o, c.c) - c.l;
  var bodySigned = range > 0 ? aiClip((c.c - c.o) / range, -1, 1) : 0;
  var closeLoc = range > 0 ? aiClip(((c.c - c.l) - (c.h - c.c)) / range, -1, 1) : 0;
  var wickRej = range > 0 ? aiClip((loWick - upWick) / range, -1, 1) : 0;
  var streak = 0, wantBull = c.c >= c.o;
  for (var sj = i; sj >= 1; sj--) {
    if ((candles[sj].c >= candles[sj].o) !== wantBull) break;
    streak++;
  }
  streak = Math.min(streak, 6) * (wantBull ? 1 : -1);
  var hi20 = -Infinity, lo20 = Infinity;
  for (var hk = Math.max(0, i - 19); hk <= i; hk++) { hi20 = Math.max(hi20, candles[hk].h); lo20 = Math.min(lo20, candles[hk].l); }
  var distHigh = isFinite(hi20) ? aiClip((c.c - hi20) / c.c, -0.5, 0.1) : 0;
  var distLow = isFinite(lo20) ? aiClip((c.c - lo20) / c.c, 0, 0.5) : 0;
  var rangePos = hi20 > lo20 ? aiClip(((c.c - lo20) / (hi20 - lo20)) - 0.5, -0.5, 0.5) : 0;
  var vwap = aiAt(ind.vwap, i);
  var vwapDist = vwap != null && vwap > 0 ? aiClip(Math.log(c.c / vwap), -0.2, 0.2) : 0;
  var dt = new Date(c.t);
  var r1 = logRet(1);
  var r1c = aiClip(r1, -0.35, 0.35);
  var hourAng = 2 * Math.PI * dt.getUTCHours() / 24;
  var dowAng = 2 * Math.PI * dt.getUTCDay() / 7;
  // Pattern context: freshest pattern ending at bar i, lightly decayed from
  // the previous two bars (strictly backwards-looking, no future candles).
  var patSig = 0;
  if (patMap) {
    var p0 = patMap[i], p1 = patMap[i - 1], p2 = patMap[i - 2];
    patSig = aiClip((p0 ? p0.score : 0) + 0.5 * (p1 ? p1.score : 0) + 0.25 * (p2 ? p2.score : 0), -1, 1);
  }
  var v5Sum = 0, v5Cnt = 0;
  for (var v5k = Math.max(0, i - 5); v5k < i; v5k++) if (candles[v5k].v > 0) { v5Sum += candles[v5k].v; v5Cnt++; }
  var v5Avg = v5Cnt > 0 ? v5Sum / v5Cnt : 0;
  var volTrend = (avgVol > 0 && v5Avg > 0) ? aiClip(Math.log(v5Avg / avgVol), -1.5, 1.5) : 0;
  var hist3 = i >= 3 ? aiAt(ind.macd && ind.macd.hist, i - 3) : null;
  var macdSlope = (hist != null && hist3 != null) ? aiClip((hist - hist3) / c.c, -0.05, 0.05) : 0;
  var adxNow = aiAt(ind.adx, i);
  var adx3 = i >= 3 ? aiAt(ind.adx, i - 3) : null;
  var adxSlope = (adxNow != null && adx3 != null) ? aiClip((adxNow - adx3) / 25, -1, 1) : 0;
  return [
    r1c, aiClip(logRet(3), -0.35, 0.35), aiClip(logRet(5), -0.35, 0.35), aiClip(logRet(10), -0.35, 0.35), aiClip(logRet(20), -0.35, 0.35),
    normAtr(r1), normAtr(logRet(5)), normAtr(logRet(20)),
    s20, s50, s200, emaCross,
    rsiC, (rsi != null && rsi3 != null) ? aiClip((rsi - rsi3) / 25, -1, 1) : 0,
    rsi != null ? Math.min(0, (rsi - 35) / 35) : 0, rsi != null ? Math.max(0, (rsi - 65) / 35) : 0,
    histC, stochK != null ? aiClip((stochK - 50) / 50, -1, 1) : 0, bbC, bbExt,
    aiAt(ind.adx, i) != null ? aiClip(aiAt(ind.adx, i) / 100, 0, 1) : 0,
    aiClip(atrPct, 0, 0.2), atrRegime, volLog, obvSlope,
    bodySigned, closeLoc, wickRej, aiClip(streak / 5, -1, 1),
    distHigh, distLow, rangePos, vwapDist,
    Math.sin(hourAng), Math.cos(hourAng), Math.sin(dowAng), Math.cos(dowAng),
    patSig, volTrend, macdSlope, adxSlope
  ];
}
function aiFitStats(samples) {
  var F = AI_FEATURE_NAMES.length, mean = [], stdv = [], j, i;
  for (j = 0; j < F; j++) {
    var s = 0;
    for (i = 0; i < samples.length; i++) s += samples[i].x[j] || 0;
    mean[j] = samples.length ? s / samples.length : 0;
  }
  for (j = 0; j < F; j++) {
    var ss = 0;
    for (i = 0; i < samples.length; i++) { var d = (samples[i].x[j] || 0) - mean[j]; ss += d * d; }
    stdv[j] = samples.length > 1 ? Math.sqrt(ss / samples.length) : 1;
    if (!(stdv[j] > 1e-9)) stdv[j] = 1;
  }
  return { mean: mean, std: stdv };
}
function aiStandardize(x, stats) {
  var z = [], j;
  for (j = 0; j < AI_FEATURE_NAMES.length; j++) {
    var v = x && x[j] != null && isFinite(x[j]) ? x[j] : stats.mean[j];
    z[j] = clamp((v - stats.mean[j]) / stats.std[j], -5, 5);
  }
  return z;
}
function aiSigmoid(z) {
  if (z >= 0) { var e = Math.exp(-z); return 1 / (1 + e); }
  var e2 = Math.exp(z);
  return e2 / (1 + e2);
}
function aiLogit(p) {
  p = clamp(p, 0.001, 0.999);
  return Math.log(p / (1 - p));
}
function aiTrainLog(samples, stats, l2, epochs) {
  var F = AI_FEATURE_NAMES.length, n = samples ? samples.length : 0;
  if (!n) return null;
  var reg = l2 != null ? l2 : AI_L2, maxEp = epochs || AI_EPOCHS;
  var Z = samples.map(function (s) { return aiStandardize(s.x, stats); });
  var w = [], j, i, ep;
  for (j = 0; j < F; j++) w.push(0);
  var mY = 0;
  for (i = 0; i < n; i++) mY += samples[i].y;
  mY = clamp(mY / n, 0.01, 0.99);
  var b = Math.log(mY / (1 - mY));
  var lr = 0.12;
  for (ep = 0; ep < maxEp; ep++) {
    var gw = [], gb = 0;
    for (j = 0; j < F; j++) gw[j] = 0;
    for (i = 0; i < n; i++) {
      var zi = Z[i], s = b;
      for (j = 0; j < F; j++) s += w[j] * zi[j];
      var err = aiSigmoid(s) - samples[i].y;
      gb += err;
      for (j = 0; j < F; j++) gw[j] += err * zi[j];
    }
    var step = lr / (1 + ep * 0.01);
    for (j = 0; j < F; j++) w[j] -= step * (gw[j] / n + reg * w[j]);
    b -= step * (gb / n);
  }
  return { mean: stats.mean, std: stats.std, w: w, b: b, mode: 'log' };
}
function aiTrainReg(samples, stats, l2, epochs) {
  var F = AI_FEATURE_NAMES.length, n = samples ? samples.length : 0;
  if (!n) return null;
  var reg = l2 != null ? l2 : AI_REG_L2, maxEp = epochs || 80;
  var Z = samples.map(function (s) { return aiStandardize(s.x, stats); });
  var w = [], j, i, ep, sy = 0;
  for (j = 0; j < F; j++) w.push(0);
  for (i = 0; i < n; i++) sy += samples[i].ay;
  var b = sy / n, lr = 0.05;
  for (ep = 0; ep < maxEp; ep++) {
    var gw = [], gb = 0;
    for (j = 0; j < F; j++) gw[j] = 0;
    for (i = 0; i < n; i++) {
      var zi = Z[i], s = b;
      for (j = 0; j < F; j++) s += w[j] * zi[j];
      var err = clamp(s - samples[i].ay, -3, 3);
      gb += err;
      for (j = 0; j < F; j++) gw[j] += err * zi[j];
    }
    var step = lr / (1 + ep * 0.01);
    for (j = 0; j < F; j++) w[j] -= step * (gw[j] / n + reg * w[j]);
    b -= step * (gb / n);
  }
  return { mean: stats.mean, std: stats.std, w: w, b: b, mode: 'reg' };
}
function aiRawOutput(model, xRaw) {
  var z = aiStandardize(xRaw, model);
  var s = model.b;
  for (var j = 0; j < AI_FEATURE_NAMES.length; j++) s += model.w[j] * z[j];
  return s;
}
function aiPredictRaw(model, xRaw) {
  var s = aiRawOutput(model, xRaw);
  return model.mode === 'log' ? aiSigmoid(s) : s;
}
/* Conservative temperature calibration: shrinks logits toward 50/50 so
   displayed odds are never overconfident. A fixed prior temperature (rather
   than a freely fitted intercept) proved far more stable out-of-sample. */
var AI_TEMP = 0.25;
function aiCalibrate(rawP) {
  return clamp(aiSigmoid(AI_TEMP * aiLogit(rawP)), 0.02, 0.98);
}
/* An edge only counts as "proven" when out-of-sample skill is meaningful,
   not merely positive: Brier skill >= 2%, AUC >= 0.54 and accuracy at least
   1 point above the baseline. Tiny positive noise (skill 0.001-0.01) is
   common on noisy price series and must never be sold as a proven edge. */
function aiHasEdge(skill, auc, acc, baseAcc, nVal) {
  if (!(skill >= 0.02 && auc >= 0.54)) return false;
  if (acc != null && baseAcc != null && acc < baseAcc + 1) return false;
  // Consistent with server/worker proven gate: when the validation sample
  // size is known it must be >=300 — a lucky 40-candle fold is not proven.
  if (nVal != null && isFinite(nVal) && nVal < 300) return false;
  return true;
}
function aiGateProb(p, baseUp, skill, auc, acc, baseAcc, nVal) {
  // Empirical base-rate prior: unproven models are heavily shrunk toward the
  // historical up-rate so weak/noisy signals do not dominate the call. A
  // proven edge keeps most of its own probability with a modest boost.
  var base = clamp(baseUp != null ? baseUp : 0.5, 0.15, 0.85);
  var k = aiHasEdge(skill, auc, acc, baseAcc, nVal) ? clamp(0.5 + skill * 10, 0.5, 0.85) : 0.2;
  return clamp(aiSigmoid(aiLogit(base) + k * (aiLogit(p) - aiLogit(base))), 0.02, 0.98);
}
function aiEvalPredictions(pairs) {
  var n = pairs.length, hits = 0, brier = 0, pos = [], neg = [];
  pairs.forEach(function (q) {
    if ((q.p >= 0.5 ? 1 : 0) === q.y) hits++;
    brier += (q.p - q.y) * (q.p - q.y);
    if (q.y === 1) pos.push(q.p); else neg.push(q.p);
  });
  var auc = null;
  if (pos.length && neg.length) {
    var wins = 0;
    pos.forEach(function (a) { neg.forEach(function (b) { wins += a > b ? 1 : a === b ? 0.5 : 0; }); });
    auc = wins / (pos.length * neg.length);
  }
  return {
    hits: hits, n: n,
    acc: n ? Math.round(hits / n * 1000) / 10 : null,
    brier: n ? brier / n : null,
    auc: auc != null ? Math.round(auc * 1000) / 1000 : null
  };
}
function aiSwingFor(rawPred, baseAy, r2) {
  if (r2 != null && r2 > 0.01) {
    var w = clamp(r2 * 4, 0, 1);
    return clamp(baseAy + (rawPred - baseAy) * w, 0.25, 2.2);
  }
  return clamp(baseAy, 0.25, 2.2);
}
function aiBuildSamples(candles, ind, h, patMap, cache) {
  var out = [], n = candles.length;
  var closedIdx = lastClosedIdx(candles, (typeof S !== 'undefined' && S.tf) || null);
  for (var i = 55; i + h <= closedIdx; i++) { // label candle closed only
    var c = candles[i], nx = candles[i + h];
    if (!c || !(c.c > 0) || !nx || !(nx.c > 0)) continue;
    if (nx.c === c.c) continue; // flat outcomes carry no direction signal
    var atr = aiAt(ind.atr, i);
    if (atr == null || !(atr > 0)) continue;
    var x = cache ? cache[i] : null;
    if (!x) {
      x = aiFeatureAt(candles, ind, i, patMap);
      if (cache && x) cache[i] = x;
    }
    if (!x) continue;
    var atrPct = atr / c.c;
    var move = atrPct > 0 ? Math.log(nx.c / c.c) / atrPct : 0;
    var reg = aiRegimeAt(candles, ind, i);
    out.push({
      i: i, x: x,
      y: nx.c > c.c ? 1 : 0,
      ay: clamp(Math.abs(move) / Math.sqrt(h), 0, 3),
      pat: patMap && patMap[i] ? patMap[i].name : '',
      reg: reg
    });
  }
  return out;
}
function aiWalkForward(samples, h) {
  var n = samples ? samples.length : 0;
  if (n < 50) return null;
  var cuts = n >= 160 ? [0.4, 0.55, 0.7, 0.85, 1.0] : [0.5, 0.75, 1.0];
  var rawFolds = [], oosReg = {}, folds = 0;
  var baseUpAll = 0, baseAyAll = 0;
  for (var bi = 0; bi < n; bi++) { baseUpAll += samples[bi].y; baseAyAll += samples[bi].ay; }
  baseUpAll /= n; baseAyAll /= n;
  for (var f = 0; f < cuts.length - 1; f++) {
    var trEnd = Math.floor(n * cuts[f]);
    var teEnd = Math.min(n, Math.floor(n * cuts[f + 1]));
    var tr = [], te = [], p;
    for (p = 0; p < trEnd - h; p++) tr.push(samples[p]);
    for (p = trEnd; p < teEnd; p++) te.push(samples[p]);
    if (tr.length < 24 || te.length < 8) continue;
    var stats = aiFitStats(tr);
    var mLog = aiTrainLog(tr, stats);
    var mReg = aiTrainReg(tr, stats);
    var fUp = 0, fAy = 0;
    tr.forEach(function (s) { fUp += s.y; fAy += s.ay; });
    fUp /= tr.length; fAy /= tr.length;
    folds++;
    var fp = [];
    te.forEach(function (s) {
      var rawP = aiPredictRaw(mLog, s.x);
      oosReg[s.i] = aiPredictRaw(mReg, s.x);
      fp.push({ i: s.i, p: rawP, y: s.y, ay: s.ay, baseUp: fUp, baseAy: fAy });
    });
    rawFolds.push(fp);
  }
  if (!rawFolds.length) return null;
  // Fixed-temperature calibration is applied to every out-of-sample fold
  // prediction; no parameter is fitted on the evaluation data.
  var calPairs = [];
  rawFolds.forEach(function (fp) {
    fp.forEach(function (q) {
      calPairs.push({ i: q.i, p: aiCalibrate(q.p), y: q.y, baseUp: q.baseUp, baseAy: q.baseAy });
    });
  });
  var ev = aiEvalPredictions(calPairs);
  var baseHits = 0, brierBase = 0;
  calPairs.forEach(function (q) {
    var bd = q.baseUp >= 0.5 ? 1 : 0;
    if (q.y === bd) baseHits++;
    brierBase += (q.baseUp - q.y) * (q.baseUp - q.y);
  });
  brierBase /= calPairs.length;
  var brierSkill = ev.brier != null && brierBase > 0 ? 1 - ev.brier / brierBase : null;
  // Ridge range model: out-of-sample R² vs training-mean predictor
  var sampleByIdx = {};
  samples.forEach(function (sm) { sampleByIdx[sm.i] = sm; }); // q.i is a candle index, not a samples[] offset
  var sse = 0, sst = 0, regN = 0;
  calPairs.forEach(function (q) {
    var s = sampleByIdx[q.i], pr = oosReg[q.i];
    if (!s || pr == null) return;
    sse += (s.ay - pr) * (s.ay - pr);
    sst += (s.ay - q.baseAy) * (s.ay - q.baseAy);
    regN++;
  });
  var r2 = regN > 0 && sst > 0 ? 1 - sse / sst : 0;
  var valPred = {}, valSwing = {}, valBase = {}, valPat = {}, valReg = {};
  calPairs.forEach(function (q) {
    valPred[q.i] = Math.round(q.p * 10000) / 10000;
    valBase[q.i] = Math.round(q.baseUp * 10000) / 10000;
    var s = sampleByIdx[q.i];
    valPat[q.i] = s && s.pat ? s.pat : '';
    valReg[q.i] = s && s.reg ? s.reg : 'range';
    if (oosReg[q.i] != null) valSwing[q.i] = Math.round(aiSwingFor(oosReg[q.i], q.baseAy, r2) * 1000) / 1000;
  });
  return {
    valPred: valPred, valSwing: valSwing, valBase: valBase, valPat: valPat, valReg: valReg,
    baseUp: baseUpAll, baseAy: baseAyAll,
    metrics: {
      acc: ev.acc,
      baseAcc: Math.round(baseHits / calPairs.length * 1000) / 10,
      baseUp: Math.round(baseUpAll * 1000) / 10,
      auc: ev.auc,
      brier: ev.brier != null ? Math.round(ev.brier * 10000) / 10000 : null,
      brierBase: Math.round(brierBase * 10000) / 10000,
      brierSkill: brierSkill != null ? Math.round(brierSkill * 1000) / 1000 : null,
      rangeR2: Math.round(r2 * 1000) / 1000,
      nVal: calPairs.length, folds: folds
    }
  };
}
function aiCurrentPrediction(model, candles, ind, patMap) {
  // Predict the upcoming/forming candle's close vs the last CLOSED candle,
  // using that closed candle's complete features — the exact setup the model
  // was trained/validated on. Feeding the partial forming candle instead
  // (half-formed body/wicks/volume) systematically distorted the odds.
  var lastIdx = lastClosedIdx(candles, (typeof S !== 'undefined' && S.tf) || null);
  if (lastIdx < 1 || !model || !model.final) return null;
  var patMapUse = patMap || aiRecentPatternMap(candles);
  var x = aiFeatureAt(candles, ind, lastIdx, patMapUse, 1);
  if (!x) return null;
  var v1 = model.validation.h1 || {}, v5 = model.validation.h5 || {};
  var rawP1 = aiPredictRaw(model.final.h1, x);
  var calP1 = aiCalibrate(rawP1);
  var p1 = aiGateProb(calP1, model.baseUp1 != null ? model.baseUp1 : 0.5, v1.brierSkill, v1.auc, v1.acc, v1.baseAcc, v1.nVal);
  var rawP5 = rawP1, calP5, p5;
  if (model.final.h5) {
    rawP5 = aiPredictRaw(model.final.h5, x);
    calP5 = aiCalibrate(rawP5);
    p5 = aiGateProb(calP5, model.baseUp5 != null ? model.baseUp5 : 0.5, v5.brierSkill, v5.auc, v5.acc, v5.baseAcc, v5.nVal);
  } else {
    calP5 = calP1;
    p5 = clamp(0.5 + (p1 - 0.5) * 0.78, 0.05, 0.95);
  }
  var z = aiStandardize(x, model.final.h1);
  var contrib = AI_FEATURE_NAMES.map(function (name, j) {
    return { name: name, value: model.final.h1.w[j] * z[j] };
  }).sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); }).slice(0, 4)
    .map(function (c2) { return { name: c2.name, contrib: Math.round(c2.value * 100) / 100, dir: c2.value > 0 ? 'UP' : c2.value < 0 ? 'DOWN' : '—' }; });
  var atr = aiAt(ind.atr, lastIdx);
  var price = candles[lastIdx].c;
  var atrPct = atr != null && atr > 0 && price > 0 ? atr / price : null;
  var swingAy1 = aiSwingFor(aiPredictRaw(model.final.reg1, x), model.baseAy1, v1.rangeR2);
  var swingAy5 = model.final.reg5 ? aiSwingFor(aiPredictRaw(model.final.reg5, x), model.baseAy5, v5.rangeR2) : swingAy1;
  var swingAtr1 = swingAy1;
  var swingAtr5 = swingAy5 * Math.sqrt(5);
  return {
    p1: p1, p5: p5, rawP1: rawP1, rawP5: rawP5, calP1: calP1, calP5: calP5,
    base1: model.baseUp1 != null ? model.baseUp1 : 0.5,
    base5: model.baseUp5 != null ? model.baseUp5 : 0.5,
    skill1: v1.brierSkill != null ? v1.brierSkill : 0,
    skill5: v5.brierSkill != null ? v5.brierSkill : 0,
    auc1: v1.auc != null ? v1.auc : 0.5,
    auc5: v5.auc != null ? v5.auc : 0.5,
    edge1: aiHasEdge(v1.brierSkill, v1.auc, v1.acc, v1.baseAcc, v1.nVal),
    edge5: aiHasEdge(v5.brierSkill, v5.auc, v5.acc, v5.baseAcc, v5.nVal),
    swingAtr1: swingAtr1, swingAtr5: swingAtr5,
    expPct1: atrPct != null ? swingAtr1 * atrPct * 100 : null,
    expPct5: atrPct != null ? swingAtr5 * atrPct * 100 : null,
    drivers: contrib
  };
}
function aiFitHorizon(candles, ind, h, patMap, cache) {
  var samples = aiBuildSamples(candles, ind, h, patMap, cache);
  if (samples.length < 50) return null;
  var wf = aiWalkForward(samples, h);
  if (!wf) return null;
  // The live final model learns only from labels that are already CLOSED candles
  // (never the still-forming last bar at n-1). Out-of-sample folds above still
  // score/predict it for the latest closed row, since their label is the live bar.
  var closed = samples.filter(function (s) { return s.i + h < candles.length - 1; });
  if (closed.length < 50) closed = samples;
  var statsAll = aiFitStats(closed);
  var logFinal = aiTrainLog(closed, statsAll);
  var regFinal = aiTrainReg(closed, statsAll);
  return {
    samples: samples.length, wf: wf,
    logFinal: logFinal, regFinal: regFinal, baseAy: wf.baseAy, baseUp: wf.baseUp
  };
}
function trainAiModel(candles, ind) {
  if (!candles || !ind || candles.length < 90) return null;
  var patMap = aiBuildPatternMap(candles);
  var cache = {};
  var h1 = aiFitHorizon(candles, ind, 1, patMap, cache);
  if (!h1) return null;
  var h5 = null;
  try { h5 = aiFitHorizon(candles, ind, 5, patMap, cache); } catch (e) { h5 = null; }
  function valBlock(fit) {
    return {
      acc: fit.wf.metrics.acc,
      baseAcc: fit.wf.metrics.baseAcc, baseUp: fit.wf.metrics.baseUp,
      auc: fit.wf.metrics.auc,
      brier: fit.wf.metrics.brier, brierBase: fit.wf.metrics.brierBase,
      brierSkill: fit.wf.metrics.brierSkill, rangeR2: fit.wf.metrics.rangeR2,
      nVal: fit.wf.metrics.nVal, folds: fit.wf.metrics.folds,
      nTrain: fit.samples - fit.wf.metrics.nVal
    };
  }
  var model = {
    trainedOn: candles.length,
    samples1: h1.samples, samples5: h5 ? h5.samples : 0,
    validation: { h1: valBlock(h1), h5: h5 ? valBlock(h5) : null },
    valPred: h1.wf.valPred, valSwing: h1.wf.valSwing,
    valBase: h1.wf.valBase, valPat: h1.wf.valPat, valReg: h1.wf.valReg,
    valSwing5: h5 ? h5.wf.valSwing : null,
    baseUp1: h1.baseUp, baseUp5: h5 ? h5.baseUp : null,
    baseAy1: h1.baseAy, baseAy5: h5 ? h5.baseAy : 1,
    final: { h1: h1.logFinal, h5: h5 ? h5.logFinal : null, reg1: h1.regFinal, reg5: h5 ? h5.regFinal : null },
    current: null
  };
  model.current = aiCurrentPrediction(model, candles, ind, patMap);
  return model;
}
var _aiCache = { key: null, model: null };
function getAiModel(candles, ind) {
  if (!candles || candles.length < 90) return null;
  var closedT = candles.length > 1 ? candles[candles.length - 2].t : 0;
  var key = S.mode + '|' + S.symbol + '|' + S.tf + '|' + candles.length + '|' + closedT;
  if (_aiCache.key === key && _aiCache.model) {
    _aiCache.model.current = aiCurrentPrediction(_aiCache.model, candles, ind, null);
    return _aiCache.model;
  }
  var m = trainAiModel(candles, ind);
  _aiCache = { key: key, model: m };
  return m;
}

/* ---------- persistent server learning memory (/api/mp-ai) ----------
   Resolved out-of-sample forecasts are synced to KV-backed server memory as
   candles close. Memory is used conservatively: a sample-sized calibration
   trim (never an override), plus a small pattern/regime conditional nudge
   only when that bucket has 20+ resolved cases. It also appears as context in
   the AI card, Chances panel and Suggestions. */
/* ---------- NSE options EOD context (/api/mp-options) ----------
   Previous-session PCR / max-pain / OI walls from NSE's official F&O
   bhavcopy EOD archive. There is no legal free live NSE option chain
   (scraping it breaks NSE terms; live needs a broker API account), so
   this is context only: a max ±2pp odds nudge that can never create a
   TAKE on its own (trigger + bracket chance gates still decide). */
function optionsSymbolFor(mode, symbol) {
  if (mode !== 'stock') return null;
  if (symbol === '^NSEI') return 'NIFTY';
  if (symbol === '^NSEBANK') return 'BANKNIFTY';
  return null;
}
function activeOptionsEod() {
  var o = (typeof S !== 'undefined') ? S.optionsEod : null;
  if (!o || !o.ok || !o.signals) return null;
  if (o.symbol !== optionsSymbolFor(S.mode, S.symbol)) return null;
  return o;
}
/* PCR (put-heavy = support written below, call-heavy = resistance above)
   plus a small max-pain magnet term. Capped at ±2pp; stale/expired = 0. */
function optionsNudgePp(payload) {
  if (!payload || !payload.ok || payload.stale || !payload.signals) return 0;
  var sig = payload.signals;
  if (sig.daysToExpiry != null && sig.daysToExpiry < 0) return 0;
  var nudge = 0;
  var pcr = sig.nearAtm && sig.nearAtm.pcrOi != null ? sig.nearAtm.pcrOi : sig.pcrOi;
  if (pcr != null && isFinite(pcr)) nudge += clamp((pcr - 0.95) * 2.5, -1.5, 1.5);
  if (sig.maxPainDistPct != null && isFinite(sig.maxPainDistPct)) {
    nudge += clamp(sig.maxPainDistPct * 0.5, -0.5, 0.5);
  }
  return Math.round(clamp(nudge, -2, 2) * 100) / 100;
}
/* The EOD nudge must never by itself cross the TAKE confidence gate
   (52% for the lean): odds already past the gate keep the full nudge,
   odds below it stop just short. */
function applyOptionsNudge(finalP, nudgePp) {
  if (!nudgePp) return finalP;
  var p = finalP + nudgePp;
  if (nudgePp > 0 && finalP < 52) p = Math.min(p, 51.9);
  if (nudgePp < 0 && finalP > 48) p = Math.max(p, 48.1);
  return p;
}
function refreshOptionsEod(attempt) {
  var sym = optionsSymbolFor(S.mode, S.symbol);
  if (!sym || typeof fetch !== 'function') return Promise.resolve(null);
  if (S._optionsReqKey === sym && S.optionsEod && S.optionsEod.symbol === sym) return Promise.resolve(S.optionsEod);
  S._optionsReqKey = sym;
  return fetchTimeout('/api/mp-options?symbol=' + encodeURIComponent(sym), 12000)
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (optionsSymbolFor(S.mode, S.symbol) !== sym) return null; // symbol switched mid-flight
      S.optionsEod = (j && j.ok) ? j : null;
      S._optionsKey = sym;
      if (S.optionsEod && !S._loading && S.candles && S.candles.length && S.ind) applyAiMemoryToState();
      // The entry/exit card rendered before this fetch resolved (showing
      // "could not be loaded"); on a closed/stale market nothing else in the
      // card signature changes, so force the re-render that paints the
      // PCR / max-pain row (or the honest failure note after retry).
      if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(true);
      if (!S.optionsEod && !attempt) return retryOptionsEod(sym);
      return S.optionsEod;
    })
    .catch(function () {
      if (optionsSymbolFor(S.mode, S.symbol) !== sym) return null;
      S.optionsEod = null;
      if (!attempt) return retryOptionsEod(sym); // _optionsReqKey stays: note reads "loading…"
      S._optionsReqKey = null;
      if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(true);
      return null;
    });
}
function retryOptionsEod(sym) {
  // One graceful retry for a transient source/proxy hiccup; the row keeps
  // its honest note meanwhile and re-renders when the retry settles.
  return new Promise(function (resolve) {
    setTimeout(function () {
      if (optionsSymbolFor(S.mode, S.symbol) !== sym) { resolve(null); return; }
      resolve(refreshOptionsEod(1));
    }, 3000);
  });
}
function aiMemoryKeyFor(mode, symbol, tf) { return mode + '|' + symbol + '|' + tf; }
function activeAiMemory() {
  var mem = (typeof S !== 'undefined') ? S.aiMemory : null;
  if (!mem) return null;
  var key = aiMemoryKeyFor(S.mode, S.symbol, S.tf);
  if (S._aiMemoryKey && S._aiMemoryKey !== key) return null;
  return mem;
}
function aiRegimeAt(candles, ind, i) {
  var c = candles && candles[i];
  if (!c || !ind) return 'range';
  var sma50v = aiAt(ind.sma50, i), adxv = aiAt(ind.adx, i);
  if (sma50v != null && sma50v > 0) {
    if (c.c > sma50v && adxv != null && adxv >= 20) return 'bullTrend';
    if (c.c < sma50v && adxv != null && adxv >= 20) return 'bearTrend';
  }
  return 'range';
}
function aiPatternAt(candles, i) {
  if (!candles || candles.length < 3) return '';
  var memMap = aiRecentPatternMap(candles);
  var rec = memMap[i != null ? i : candles.length - 1];
  return rec && rec.name ? rec.name : '';
}
/* Worker taxonomy port (worker/src/index.js patternAt/regimeAt, exact):
   server memory buckets are keyed by these names (none/strong-bull/
   breakout20/inside-bar, bulltrend/beartrend/range). Page display pattern
   names never matched those buckets, so the validated blend/interBlend/
   gates never fired. Display patterns (aiPatternAt) are unchanged. */
function workerSmaAt(candles, end, n) {
  if (end + 1 < n) return null;
  var s = 0;
  for (var i = end - n + 1; i <= end; i++) s += candles[i].c;
  return s / n;
}
function workerRegimeAt(candles, i) {
  var s50 = workerSmaAt(candles, i, 50);
  var s20 = workerSmaAt(candles, i, 20);
  if (s50 == null || s20 == null) return 'range';
  if (candles[i].c > s50 && s20 > s50) return 'bulltrend';
  if (candles[i].c < s50 && s20 < s50) return 'beartrend';
  return 'range';
}
function workerPatternAt(candles, i) {
  if (!candles || i < 21 || !candles[i] || !candles[i - 1]) return 'none';
  var c = candles[i], p = candles[i - 1];
  var range = c.h - c.l;
  if (range <= 0) return 'none';
  var body = Math.abs(c.c - c.o);
  var upper = c.h - Math.max(c.c, c.o);
  var lower = Math.min(c.c, c.o) - c.l;
  var prevBody = Math.abs(p.c - p.o);
  var hi20 = -Infinity, lo20 = Infinity;
  for (var k = i - 20; k < i; k++) { hi20 = Math.max(hi20, candles[k].h); lo20 = Math.min(lo20, candles[k].l); }
  if (c.c > hi20) return 'breakout20';
  if (c.c < lo20) return 'breakdown20';
  if (p.c < p.o && c.c > c.o && c.c >= p.o && c.o <= p.c && body > prevBody) return 'bullish-engulfing';
  if (p.c > p.o && c.c < c.o && c.c <= p.o && c.o >= p.c && body > prevBody) return 'bearish-engulfing';
  if (body / range < 0.1) return 'doji';
  if (lower > body * 2 && upper < body) return 'hammer';
  if (upper > body * 2 && lower < body) return 'shooting-star';
  if (c.h <= p.h && c.l >= p.l) return 'inside-bar';
  if (c.c > c.o && body / range > 0.7) return 'strong-bull';
  if (c.c < c.o && body / range > 0.7) return 'strong-bear';
  return 'none';
}

/* Market-maker buckets live (same definitions as worker
 * marketMakerAt): sweep / trap / absorption-accumulation / VWAP
 * deviation / supply-demand zone, from candles up to idx only. */
function marketMakerNow(candles, idx) {
  var cur = candles[idx]; if (!cur || !(cur.c > 0)) return null;
  var out = {}, hi = -Infinity, lo = Infinity, volSum = 0, volN = 0, pv = 0, vv = 0, rangeSum = 0;
  for (var k = Math.max(0, idx - 20); k < idx; k++) {
    var c = candles[k]; if (!c || !(c.c > 0)) continue;
    hi = Math.max(hi, c.h); lo = Math.min(lo, c.l);
    if (c.v > 0) { volSum += c.v; volN += 1; pv += c.c * c.v; vv += c.v; }
    rangeSum += (c.h - c.l) / c.c;
  }
  if (!isFinite(hi) || !isFinite(lo)) return null;
  var rng = Math.max(cur.h - cur.l, 1e-12), closeLoc = (cur.c - cur.l) / rng;
  var avgVol = volN ? volSum / volN : 0;
  var volRatio = avgVol > 0 && cur.v > 0 ? cur.v / avgVol : null;
  if (cur.h > hi && cur.c < hi) out.mmSweep = 'sweep-up';
  else if (cur.l < lo && cur.c > lo) out.mmSweep = 'sweep-down';
  if (cur.c > hi && closeLoc < 0.55) out.mmTrap = 'trap-up';
  else if (cur.c < lo && closeLoc > 0.45) out.mmTrap = 'trap-down';
  else if (cur.c > hi) out.mmTrap = 'breakout-up';
  else if (cur.c < lo) out.mmTrap = 'breakout-down';
  var body = Math.abs(cur.c - cur.o) / rng, avgRange = rangeSum / 20;
  var tight = avgRange > 0 && (hi - lo) / cur.c < avgRange * 6;
  if (volRatio != null && volRatio >= 2 && body <= 0.25) out.mmFlow = closeLoc >= 0.5 ? 'absorb-sell' : 'absorb-buy';
  else if (volRatio != null && volRatio >= 2.5 && body >= 0.7) out.mmFlow = cur.c >= cur.o ? 'climax-up' : 'climax-down';
  else if (tight && volRatio != null && volRatio >= 1.3)
    out.mmFlow = closeLoc >= 0.55 ? 'accumulation' : closeLoc <= 0.45 ? 'distribution' : 'range-build';
  if (vv > 0) {
    var vwap = pv / vv, dev = (cur.c - vwap) / vwap, band = Math.max(avgRange * 0.8, 0.001);
    out.mmVwap = dev > band ? 'vwap-far-above' : dev < -band ? 'vwap-far-below' : dev >= 0 ? 'vwap-above' : 'vwap-below';
  }
  var near = Math.max(avgRange * 0.5, 0.0005);
  if (Math.abs(cur.c - lo) / cur.c <= near) out.mmZone = 'demand-zone';
  else if (Math.abs(cur.c - hi) / cur.c <= near) out.mmZone = 'supply-zone';
  else if (cur.c > hi) out.mmZone = 'above-supply';
  else if (cur.c < lo) out.mmZone = 'below-demand';
  return out;
}
function aiMemoryAdjust(p, mem, pattern, regime, prevUp, volNow, mmNow) {
  var base = clamp(p == null ? 0.5 : p, 0.02, 0.98);
  if (!mem || !(mem.n >= 16)) return { p: base, applied: false, adjPp: 0, note: '', bucket: null, gateBlocked: false, blendApplied: false, interApplied: false };
  var n = mem.n | 0, adj = 0, parts = [];
  var calBias = mem.calBias != null && isFinite(mem.calBias) ? mem.calBias : 0;
  if (Math.abs(calBias) > 0.01) {
    var calAdj = clamp(-calBias * 0.5 * Math.min(1, n / 60), -0.035, 0.035);
    if (Math.abs(calAdj) >= 0.001) {
      adj += calAdj;
      parts.push('calibration trim ' + (calAdj >= 0 ? '+' : '') + (calAdj * 100).toFixed(1) + ' pp');
    }
  }
  var bucket = null, patStatAll = null, regStatAll = null;
  try {
    // Server stores pattern buckets as slugs ("bullish-engulfing");
    // page pattern names are display form ("Bullish Engulfing").
    var patKey = pattern ? String(pattern).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : '';
    var patStat = mem.patternStats ? (mem.patternStats[patKey] || mem.patternStats[pattern] || null) : null;
    patStatAll = patStat;
    if (pattern && patStat && patStat.n >= 20) {
      bucket = { type: 'pattern', name: pattern, s: patStat };
    }
    if (regime && mem.regimeStats) {
      var regKey = regime;
      var regStat = mem.regimeStats[regKey] || mem.regimeStats[String(regime).toLowerCase()] || null;
      if (!regStat) {
        var lowReg = String(regime).toLowerCase();
        var rKeys = Object.keys(mem.regimeStats);
        for (var rk = 0; rk < rKeys.length; rk++) {
          if (rKeys[rk].toLowerCase() === lowReg) { regStat = mem.regimeStats[rKeys[rk]]; break; }
        }
      }
      regStatAll = regStat;
      if (!bucket && regStat && regStat.n >= 20) bucket = { type: 'regime', name: regime, s: regStat };
    }
  } catch (e) { bucket = null; }
  // Round 3 losing-symbol conditional blend: simulation showed a stronger
  // pattern+regime empirical up-rate correction helps measured-losing
  // symbols (BTC 46.8->50.0) but hurts winners, so it applies ONLY when
  // n>=200 and (acc<49% or AUC<0.48). Winners keep the weak nudge below.
  var losingSymbol = n >= 200 && ((mem.acc != null && isFinite(mem.acc) && mem.acc < 49) || (mem.auc != null && mem.auc < 0.48));
  var blendApplied = false;
  if (losingSymbol && mem.baseUp != null && isFinite(mem.baseUp)) {
    var blendAdj = 0;
    if (patStatAll && patStatAll.n >= 12 && patStatAll.upPct != null) {
      blendAdj += clamp(((patStatAll.upPct - mem.baseUp) / 100) * 0.8 * (patStatAll.n / (patStatAll.n + 30)), -0.08, 0.08);
    }
    if (regStatAll && regStatAll.n >= 12 && regStatAll.upPct != null) {
      blendAdj += clamp(((regStatAll.upPct - mem.baseUp) / 100) * 0.4 * (regStatAll.n / (regStatAll.n + 30)), -0.05, 0.05);
    }
    if (Math.abs(blendAdj) >= 0.001) {
      adj += blendAdj;
      blendApplied = true;
      parts.push('lean corrected from past results (' + (blendAdj >= 0 ? '+' : '') + (blendAdj * 100).toFixed(1) + ' points)');
    }
  } else if (bucket && mem.baseUp != null && isFinite(mem.baseUp)) {
    // Winners may use pattern AND regime history (each capped, total clamp below).
    var condParts = [{ type: bucket.type, s: bucket.s }];
    var otherStat = bucket.type === 'pattern' ? regStatAll : patStatAll;
    if (otherStat && otherStat.n >= 20 && otherStat.upPct != null)
      condParts.push({ type: bucket.type === 'pattern' ? 'regime' : 'pattern', s: otherStat });
    condParts.forEach(function (cp) {
      var edgeBucket = (cp.s.upPct - mem.baseUp) / 100;
      var bw = Math.min(1, cp.s.n / (cp.s.n + 30));
      var condAdj = clamp(edgeBucket * 0.15 * bw, -0.02, 0.02);
      if (Math.abs(condAdj) >= 0.001) {
        adj += condAdj;
        parts.push(cp.type + ' history (' + cp.s.n + ' cases) ' + (condAdj >= 0 ? 'up' : 'down') + ' nudge');
      }
    });
  }
  // Round 4 validated pattern x regime interaction blend: the pair
  // (e.g. strong-bear in range) carries signal beyond pattern/regime
  // alone. Applied ONLY when the server walk-forward validation on this
  // symbol beat ungated by >1pp (mem.interBlend non-null) — simulation:
  // BTC +2.9pp, BankNifty +1.8pp, ETH +0.4pp, winners where it does not
  // help stay untouched, and it self-disables if validation stops
  // passing. k=0.6, cap 6pp, shrink n/(n+30), bucket n>=12.
  var interApplied = false;
  if (mem.interBlend && mem.interStats && pattern && regime && mem.baseUp != null && isFinite(mem.baseUp)) {
    var iPatKey = String(pattern).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    var iStat = mem.interStats[iPatKey + '|' + String(regime).toLowerCase()] || null;
    if (iStat && iStat.n >= 12 && iStat.upPct != null) {
      var interAdj = clamp(((iStat.upPct - mem.baseUp) / 100) * 0.6 * (iStat.n / (iStat.n + 30)), -0.06, 0.06);
      if (Math.abs(interAdj) >= 0.001) {
        adj += interAdj;
        interApplied = true;
        parts.push('lean corrected from past pattern results, checked on old data (' + (interAdj >= 0 ? '+' : '') + (interAdj * 100).toFixed(1) + ' points)');
      }
    }
  }
  // Round 5 session-phase blend: applied ONLY when server walk-forward
  // validation on this symbol beat ungated by >1pp (mem.phaseBlend).
  var phaseApplied = false;
  if (mem.phaseBlend && mem.phaseStats && mem.baseUp != null && isFinite(mem.baseUp)) {
    var phKey = sessionPhase(Date.now(), S.mode);
    var phStat = phKey !== 'off' ? mem.phaseStats[phKey] : null;
    if (phStat && phStat.n >= 30 && phStat.upPct != null) {
      var phAdj = clamp(((phStat.upPct - mem.baseUp) / 100) * 0.6 * (phStat.n / (phStat.n + 30)), -0.05, 0.05);
      if (Math.abs(phAdj) >= 0.001) {
        adj += phAdj; phaseApplied = true;
        parts.push('session-time lean from past results, checked on old data (' + (phAdj >= 0 ? '+' : '') + (phAdj * 100).toFixed(1) + ' points)');
      }
    }
  }
  // Round 6 challengers: previous-candle outcome, weekday and
  // confidence-band calibration. Each applies ONLY when the server
  // walk-forward validation on this symbol beat ungated by >1pp
  // (mem.prevBlend / weekdayBlend / bandBlend non-null); otherwise the
  // lean is untouched. Plain-English notes, capped like phase blend.
  var round6Applied = false;
  if (mem.baseUp != null && isFinite(mem.baseUp)) {
    if (mem.prevBlend && mem.prevStats && prevUp != null) {
      var pvStat = mem.prevStats[prevUp ? 'prev-up' : 'prev-down'] || null;
      if (pvStat && pvStat.n >= 30 && pvStat.upPct != null) {
        var pvAdj = clamp(((pvStat.upPct - mem.baseUp) / 100) * 0.6 * (pvStat.n / (pvStat.n + 30)), -0.05, 0.05);
        if (Math.abs(pvAdj) >= 0.001) {
          adj += pvAdj; round6Applied = true;
          parts.push('previous-candle lean from past results, checked on old data (' + (pvAdj >= 0 ? '+' : '') + (pvAdj * 100).toFixed(1) + ' points)');
        }
      }
    }
    if (mem.weekdayBlend && mem.weekdayStats) {
      var wdKey = 'wd' + (S.mode === 'crypto' ? new Date().getUTCDay() : istParts(Date.now()).wd);
      var wdStat = mem.weekdayStats[wdKey] || null;
      if (wdStat && wdStat.n >= 30 && wdStat.upPct != null) {
        var wdAdj = clamp(((wdStat.upPct - mem.baseUp) / 100) * 0.6 * (wdStat.n / (wdStat.n + 30)), -0.05, 0.05);
        if (Math.abs(wdAdj) >= 0.001) {
          adj += wdAdj; round6Applied = true;
          parts.push('weekday lean from past results, checked on old data (' + (wdAdj >= 0 ? '+' : '') + (wdAdj * 100).toFixed(1) + ' points)');
        }
      }
    }
  }
  if (mem.bandBlend && mem.bandStats) {
    var bdKey = base < 0.45 ? 'b35' : base < 0.5 ? 'b45' : base < 0.55 ? 'b50' : 'b55';
    var bdStat = mem.bandStats[bdKey] || null;
    if (bdStat && bdStat.n >= 30 && bdStat.upPct != null && bdStat.avgP != null) {
      var bdAdj = clamp(((bdStat.upPct - bdStat.avgP) / 100) * 0.6 * (bdStat.n / (bdStat.n + 30)), -0.05, 0.05);
      if (Math.abs(bdAdj) >= 0.001) {
        adj += bdAdj; round6Applied = true;
        parts.push('confidence check from past results, checked on old data (' + (bdAdj >= 0 ? '+' : '') + (bdAdj * 100).toFixed(1) + ' points)');
      }
    }
  }
  // AI team ensemble v2: 37 specialist variants, server-measured
  // weights + buckets (mem.ensemble.specStats); only when walk-forward
  // validation beat the champion by >1pp (mem.ensemble non-null).
  // Page recomputes the same specialist keys live and votes identically.
  var ensembleApplied = false;
  if (mem.ensemble && mem.ensemble.weights && mem.baseUp != null && isFinite(mem.baseUp)) {
    var ew = mem.ensemble.weights;
    var patKeyE = pattern ? String(pattern).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : null;
    var regKeyE = regime ? String(regime).toLowerCase() : null;
    var phKeyE = sessionPhase(Date.now(), S.mode);
    var istE = istParts(Date.now());
    var wdNumE = S.mode === 'crypto' ? new Date().getUTCDay() : istE.wd;
    var wdKeyE = 'wd' + wdNumE;
    var prevKeyE = prevUp != null ? (prevUp ? 'prev-up' : 'prev-down') : null;
    var bandKeyE = base < 0.45 ? 'b35' : base < 0.5 ? 'b45' : base < 0.55 ? 'b50' : 'b55';
    var famMapE = { 'breakout20': 'bull', 'bullish-engulfing': 'bull', 'hammer': 'bull', 'strong-bull': 'bull',
      'breakdown20': 'bear', 'bearish-engulfing': 'bear', 'shooting-star': 'bear', 'strong-bear': 'bear',
      'doji': 'neutral', 'inside-bar': 'neutral', 'none': 'neutral' };
    var famE = patKeyE ? (famMapE[patKeyE] || 'neutral') : null;
    var regFamE = regKeyE ? (regKeyE === 'range' ? 'range' : 'trend') : null;
    var hrE = S.mode === 'crypto' ? new Date().getUTCHours() : Math.floor(istE.min / 60);
    var minE = S.mode === 'crypto' ? new Date().getUTCMinutes() : istE.min % 60;
    var wdGrpE = wdNumE === 1 ? 'mon' : wdNumE === 5 ? 'fri' : (wdNumE === 0 || wdNumE === 6) ? 'wknd' : 'midwk';
    var strengthE = Math.abs(base - 0.5) >= 0.08 ? 'strong' : Math.abs(base - 0.5) >= 0.03 ? 'mod' : 'weak';
    var JE = function () { for (var a = 0; a < arguments.length; a++) if (!arguments[a]) return null; return Array.prototype.join.call(arguments, '|'); };
    var specKeysE = {
      pattern: patKeyE, regime: regKeyE, phase: phKeyE, weekday: wdKeyE, prev: prevKeyE,
      inter: JE(patKeyE, regKeyE), band: bandKeyE, ctx: null, sent: (S.newsSentiment && S.newsSentiment.bucket) || null,
      hour2: 'h' + Math.floor(hrE / 2), hour4: 'h4-' + Math.floor(hrE / 4), minQ: 'mq' + Math.floor(minE / 15),
      patFamily: famE, regFamily: regFamE, weekdayGroup: wdGrpE, strength: strengthE,
      dirStrength: (base >= 0.5 ? 'up' : 'down') + '-' + strengthE,
      patPhase: JE(patKeyE, phKeyE), regPhase: JE(regKeyE, phKeyE), patWeekday: JE(patKeyE, wdKeyE),
      regWeekday: JE(regKeyE, wdKeyE), prevReg: JE(prevKeyE, regKeyE), prevPat: JE(prevKeyE, patKeyE),
      prevPhase: JE(prevKeyE, phKeyE), bandReg: JE(bandKeyE, regKeyE), bandPat: JE(bandKeyE, patKeyE),
      bandPhase: JE(bandKeyE, phKeyE), weekdayPhase: JE(wdKeyE, phKeyE), ctxReg: null, ctxPat: null,
      prevWeekday: JE(prevKeyE, wdKeyE), bandWeekday: JE(bandKeyE, wdKeyE), famReg: JE(famE, regKeyE),
      famPhase: JE(famE, phKeyE), prevBand: JE(prevKeyE, bandKeyE), ctxPhase: null, ctxWeekday: null,
      famBand: JE(famE, bandKeyE), vol: volNow || null, volReg: JE(volNow, regKeyE), volPat: JE(volNow, patKeyE), prev2: null,
      sentReg: JE((S.newsSentiment && S.newsSentiment.bucket) || null, regKeyE),
      sentPat: JE((S.newsSentiment && S.newsSentiment.bucket) || null, patKeyE),
      sentPhase: JE((S.newsSentiment && S.newsSentiment.bucket) || null, phKeyE),
      volPhase: JE(volNow, phKeyE), volBand: JE(volNow, bandKeyE),
      volSent: JE(volNow, (S.newsSentiment && S.newsSentiment.bucket) || null),
      ctxSent: null, prevVol: JE(prevKeyE, volNow),
      prevSent: JE(prevKeyE, (S.newsSentiment && S.newsSentiment.bucket) || null),
      famVol: JE(famE, volNow), strengthVol: JE(strengthE, volNow),
      dirVol: JE((base >= 0.5 ? 'up' : 'down'), volNow),
      hourReg: JE('h' + Math.floor(hrE / 2), regKeyE),
      hourPat: JE('h' + Math.floor(hrE / 2), patKeyE),
      minReg: JE('mq' + Math.floor(minE / 15), regKeyE),
      prev3: null, patPrev2: null, regPrev2: null,
      mmSweep: (mmNow && mmNow.mmSweep) || null, mmTrap: (mmNow && mmNow.mmTrap) || null,
      mmFlow: (mmNow && mmNow.mmFlow) || null, mmVwap: (mmNow && mmNow.mmVwap) || null,
      mmZone: (mmNow && mmNow.mmZone) || null, mmCrowd: (mmNow && mmNow.mmCrowd) || null,
      mmSweepReg: JE(mmNow && mmNow.mmSweep, regKeyE), mmTrapReg: JE(mmNow && mmNow.mmTrap, regKeyE),
      mmFlowReg: JE(mmNow && mmNow.mmFlow, regKeyE), mmFlowVol: JE(mmNow && mmNow.mmFlow, volNow),
      mmVwapReg: JE(mmNow && mmNow.mmVwap, regKeyE), mmZonePat: JE(mmNow && mmNow.mmZone, patKeyE)
    };
    var wSumE = 0, pSumE = 0, votersE = 0;
    var specVotesE = [];
    if (mem.ensemble.specStats) {
      Object.keys(specKeysE).forEach(function (name) {
        var k = specKeysE[name], w = ew[name] || 0;
        var bucket = k && mem.ensemble.specStats[name] ? mem.ensemble.specStats[name][k] : null;
        if (bucket && bucket.n >= 20 && bucket.upPct != null && w > 0) {
          var ww = w * (bucket.n / (bucket.n + 30));
          var cfgE = mem.ensemble.config;
          if (cfgE && cfgE.exp && cfgE.exp !== 1) ww = Math.pow(ww, cfgE.exp);
          wSumE += ww; pSumE += ww * (bucket.upPct / 100); votersE += 1;
          specVotesE.push({ name: name, key: k, weight: ww, upPct: bucket.upPct, n: bucket.n });
        }
      });
    }
    if (wSumE > 0) {
      var cfgE2 = mem.ensemble.config;
      var ensP = (cfgE2 && cfgE2.champW)
        ? (cfgE2.champW * base + pSumE) / (cfgE2.champW + wSumE)
        : pSumE / wSumE;
      var ensAdj = clamp((ensP - mem.baseUp / 100) * 0.5, -0.06, 0.06);
      if (Math.abs(ensAdj) >= 0.001) {
        adj += ensAdj; ensembleApplied = true;
        parts.push('AI team vote (' + votersE + ' specialists, checked on old data) (' + (ensAdj >= 0 ? '+' : '') + (ensAdj * 100).toFixed(1) + ' points)');
      }
    }
  }
  // Top specialists on top: ranked by measured weight x sample, shown
  // prominently in Simple view; sentiment specialist joins the vote
  // only when its measured weight proves out (validated-only).
  try {
    if (typeof specVotesE !== 'undefined' && specVotesE.length) {
      S.topSpecialists = specVotesE.slice().sort(function (a, b) { return b.weight - a.weight; }).slice(0, 5);
    } else if (mem.ensemble && mem.ensemble.topSpecialists) S.topSpecialists = mem.ensemble.topSpecialists;
    else if (mem.ensembleInfo && mem.ensembleInfo.topSpecialists) S.topSpecialists = mem.ensembleInfo.topSpecialists;
  } catch (e) {}
  if (S.newsSentiment && (S.newsSentiment.pos + S.newsSentiment.neg) >= 3) {
    parts.push('news sentiment checked by AI: ' + S.newsSentiment.label + ' (' + S.newsSentiment.pos + ' positive / ' + S.newsSentiment.neg + ' negative headlines' +
      ((typeof specVotesE !== 'undefined' && specVotesE.some(function (v) { return v.name === 'sent'; })) ? ', sentiment specialist voting' : ', sentiment specialist still learning — not moving odds yet') + ')');
  }
  var validatedApplied = blendApplied || interApplied || phaseApplied || round6Applied || ensembleApplied;
  adj = clamp(adj, validatedApplied ? -0.13 : -0.05, validatedApplied ? 0.13 : 0.05);
  var applied = Math.abs(adj) >= 0.002;
  var pOut = clamp(base + (applied ? adj : 0), 0.03, 0.97);
  // Recent-drift shrink: poor last-20 form (<45%) means regime may have
  // shifted — pull odds toward 50% rather than full confidence.
  if (mem.recent && mem.recent.acc != null && mem.recent.n >= 8 && mem.recent.acc < 45) {
    var driftStrength = Math.min(0.5, (50 - mem.recent.acc) / 50);
    var shrunk = clamp(0.5 + (pOut - 0.5) * (1 - driftStrength), 0.03, 0.97);
    if (Math.abs(shrunk - pOut) >= 0.001) {
      pOut = shrunk;
      applied = true;
      parts.push('recent form ' + mem.recent.acc + '% — odds pulled toward 50%');
    }
  }
  // Hit-ratio gate (from measured AI data): regimes where past calls hit
  // under 48% on 100+ cases (e.g. Nifty range 46.2%, BTC range 43%),
  // patterns whose accuracy shrunk toward the symbol average is under 48%
  // on 50+ cases (e.g. Nifty strong-bull 45.8% n=59, shooting-star 46.2%
  // n=52), and anti-predictive symbols (AUC < 0.48 on 300+, e.g. BTC 15m
  // 0.462) lose money when called at full strength. Shrink odds hard
  // toward 50 and block TAKE POSITION there — hit ratio improves by
  // skipping bad setups, never by faking confidence. Pattern accuracy is
  // shrunk with a 20-case prior at the symbol hit rate so a small sample
  // cannot block on noise. Recomputed from live memory every load.
  var gateBlocked = false, gateNote = '', gateAcc = null;
  try {
    var regStat2 = null;
    if (regime && mem.regimeStats) {
      regStat2 = mem.regimeStats[regime] || null;
      if (!regStat2) {
        var low2 = String(regime).toLowerCase(), ks2 = Object.keys(mem.regimeStats);
        for (var k2 = 0; k2 < ks2.length; k2++) if (ks2[k2].toLowerCase() === low2) { regStat2 = mem.regimeStats[ks2[k2]]; break; }
      }
    }
    var patStat2 = null;
    if (pattern && mem.patternStats) {
      var patKey2 = String(pattern).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      patStat2 = mem.patternStats[patKey2] || mem.patternStats[pattern] || null;
    }
    var patAcc = patStat2 ? (patStat2.acc != null ? patStat2.acc : (patStat2.hits != null && patStat2.n ? patStat2.hits / patStat2.n * 100 : null)) : null;
    var priorAcc = (mem.acc != null && isFinite(mem.acc)) ? mem.acc : 50;
    var patShrunkAcc = (patStat2 && patAcc != null && patStat2.n > 0)
      ? (patAcc * patStat2.n + priorAcc * 20) / (patStat2.n + 20) : null;
    // Soft gate: poor past hit rate shrinks odds + smaller-size penalty,
    // it no longer hard-blocks TAKE on a confirmed clear move. Hard block
    // only when gated bucket acc <45% AND confidence <55 (renderVerdict).
    if (regStat2 && regStat2.n >= 100 && regStat2.acc != null && regStat2.acc < 48) {
      gateBlocked = true; gateAcc = regStat2.acc;
      gateNote = 'past calls in this market type were right only ' + regStat2.acc + '% of ' + regStat2.n + ' — smaller size';
    } else if (patStat2 && patStat2.n >= 50 && patShrunkAcc != null && patShrunkAcc < 48) {
      gateBlocked = true; gateAcc = Math.round(patShrunkAcc * 10) / 10;
      gateNote = 'past calls on this candle pattern were right only ' + (Math.round(patAcc * 10) / 10) + '% of ' + patStat2.n + ' — smaller size';
    } else if (mem.auc != null && mem.auc < 0.48 && n >= 300) {
      gateBlocked = true; gateAcc = (mem.acc != null && isFinite(mem.acc)) ? mem.acc : null;
      gateNote = 'past calls here were often wrong (' + n + ' calls checked) — smaller size';
    } else if (losingSymbol) {
      gateBlocked = true; gateAcc = (mem.acc != null && isFinite(mem.acc)) ? mem.acc : null;
      gateNote = 'past calls right only ' + mem.acc + '% of ' + n + ' — smaller size';
    }
    if (gateBlocked && !validatedApplied) { // validated blend lean (incl. phase/round-6) must not be shrunk away
      pOut = clamp(0.5 + (pOut - 0.5) * 0.5, 0.03, 0.97);
      applied = true;
      parts.push(gateNote);
    }
    // Precision calibration: server walk-forward validated shrink factor
    // for odds deviation (Brier-proven out-of-sample) — honest confidence.
    if (mem.calib && mem.calib.factor && mem.calib.factor !== 1) {
      pOut = clamp(0.5 + (pOut - 0.5) * mem.calib.factor, 0.03, 0.97);
      applied = true;
      parts.push('precision calibration x' + mem.calib.factor + ' (Brier ' + mem.calib.brierBefore + ' -> ' + mem.calib.brierAfter + ')');
    }
  } catch (e) {}
  var adjPp = Math.round((pOut - base) * 1000) / 10;
  return {
    p: pOut, applied: applied, adjPp: adjPp, gateBlocked: gateBlocked, gateNote: gateNote, gateAcc: gateAcc, blendApplied: blendApplied, interApplied: interApplied, losingSymbol: losingSymbol,
    note: applied ? ('Learned from ' + n + ' past calls: ' + parts.join(' + ') + ' = ' + (adjPp >= 0 ? '+' : '') + adjPp + ' points.') : '',
    bucket: bucket ? { type: bucket.type, name: bucket.name, n: bucket.s.n, upPct: bucket.s.upPct, adjPp: adjPp } : null
  };
}
function aiMemoryPlainText(mem) {
  if (!mem) {
    var st = (typeof S !== 'undefined') ? S._aiMemoryState : null;
    if (st && st.configured === false) {
      var warn = String(st.warning || '').trim();
      if (warn && !/^No KV binding/i.test(warn)) return 'Server memory unavailable (' + warn + ') — learning stays local to this browser.';
      return 'Not configured on this deployment (no KV binding) — learning stays local to this browser.';
    }
    return 'Not loaded yet — resolved forecasts sync automatically as candles close.';
  }
  if (!(mem.n > 0)) return 'Connected — no resolved forecasts stored for this symbol yet. It learns as candles close.';
  var bits = [mem.n + ' resolved forecast' + (mem.n === 1 ? '' : 's') + ' stored'];
  if (mem.acc != null && mem.baseAcc != null) bits.push('right ' + mem.acc + '% vs ' + mem.baseAcc + '% baseline');
  if (mem.brierSkill != null) bits.push('Brier skill ' + (mem.brierSkill >= 0 ? '+' : '') + (mem.brierSkill * 100).toFixed(1) + '%');
  if (mem.recent && mem.recent.acc != null) bits.push('last ' + mem.recent.n + ': ' + mem.recent.acc + '%');
  bits.push(mem.proven ? 'meets the skill gate' : 'not yet a proven edge');
  if (mem.lessons && mem.lessons.length) {
    var lesson = String(mem.lessons[0] || '');
    if (lesson && bits.join(' ').indexOf(lesson) < 0) bits.push(lesson);
  }
  var out = bits.join(' · ');
  if (!/\.$/.test(out)) out += '.';
  return out;
}
function buildAiMemoryModel(ai) {
  if (!ai || !ai.validation || !ai.validation.h1) return null;
  var h1v = ai.validation.h1, h5v = ai.validation.h5;
  return {
    acc: h1v.acc, baseAcc: h1v.baseAcc, auc: h1v.auc, brierSkill: h1v.brierSkill,
    nVal: h1v.nVal, samples: ai.samples1,
    edge1: !!(ai.current && ai.current.edge1), edge5: !!(ai.current && ai.current.edge5)
  };
}
function buildAiMemoryContext(ai) {
  try {
    if (!S.candles || !S.candles.length || !S.ind) return null;
    var i = S.candles.length - 1, lastC = S.candles[i];
    var atr = aiAt(S.ind.atr, i);
    var patMap = aiRecentPatternMap(S.candles);
    return {
      trendScore: S.scores && isFinite(S.scores.overall) ? S.scores.overall : null,
      rsi: aiAt(S.ind.rsi, i),
      adx: aiAt(S.ind.adx, i),
      atrPct: atr != null && lastC.c > 0 ? Math.round(atr / lastC.c * 10000) / 100 : null,
      regime: workerRegimeAt(S.candles, i),
      pattern: workerPatternAt(S.candles, i)
    };
  } catch (e) { return null; }
}
function collectResolvedAiRecords(ai, max) {
  if (!ai || !ai.valPred || !S.candles) return [];
  var n = S.candles.length, out = [];
  Object.keys(ai.valPred).forEach(function (k) {
    var i = +k;
    if (!isFinite(i) || i < 0 || i + 1 >= n) return;
    var p = ai.valPred[k];
    if (typeof p !== 'number' || !isFinite(p) || p < 0 || p > 1) return;
    var c = S.candles[i], nx = S.candles[i + 1];
    if (!c || !nx || !(c.t > 0) || !(c.c > 0) || !(nx.c > 0)) return;
    // The outcome candle must be closed already (a still-forming candle's
    // provisional move is never stored as a resolved label).
    var outcomeClosed = (i + 1 < n - 1) || candleCloseTime(nx.t, S.tf) <= Date.now();
    if (!outcomeClosed) return;
    if (nx.c === c.c) return; // flat outcomes carry no direction label
    var tfMs = tfMsFor(S.tf);
    if (tfMs && nx.t - c.t > tfMs * 1.5) return; // overnight/weekend gap is not a next-candle move
    out.push({
      src: 'replay', issuedAt: c.t, // walk-forward replay, not a live-issued forecast
      t: c.t,
      p: Math.round(p * 10000) / 10000,
      y: nx.c > c.c ? 1 : 0,
      b: ai.valBase && ai.valBase[i] != null ? Math.round(ai.valBase[i] * 10000) / 10000 : null,
      pat: workerPatternAt(S.candles, i), // worker taxonomy: same buckets as worker lane
      reg: workerRegimeAt(S.candles, i)
    });
  });
  out.sort(function (a, b) { return a.t - b.t; });
  return out.slice(-(max || 60));
}
function refreshAiMemory() {
  if (typeof fetch !== 'function') return Promise.resolve(null);
  var mode = S.mode, symbol = S.symbol, tf = S.tf, key = aiMemoryKeyFor(mode, symbol, tf);
  if (S._aiMemReqKey === key && S._aiMemPromise) return S._aiMemPromise;
  S._aiMemReqKey = key;
  var req = fetchTimeout('/api/mp-ai?mode=' + encodeURIComponent(mode) + '&symbol=' + encodeURIComponent(symbol) + '&tf=' + encodeURIComponent(tf), 4500)
    .then(function (r) { return r.json(); })
    .then(function (j) {
      if (aiMemoryKeyFor(S.mode, S.symbol, S.tf) !== key) return null;
      if (!j || !j.ok) { S._aiMemoryState = { configured: false, persisted: false, warning: (j && j.error) || 'Memory endpoint unavailable' }; return null; }
      S._aiMemoryState = { configured: !!j.configured, persisted: !!j.persisted, warning: j.warning || '', noKv: !j.configured };
      if (j.configured) { S.aiMemory = j.memory || null; S._aiMemoryKey = key; return S.aiMemory; }
      S.aiMemory = null;
      return null;
    })
    .catch(function () {
      if (aiMemoryKeyFor(S.mode, S.symbol, S.tf) === key) S._aiMemoryState = { configured: false, persisted: false, warning: 'Memory endpoint unavailable' };
      return null;
    });
  var wrapped = req.then(function (mem) {
    if (S._aiMemReqKey === key) { S._aiMemReqKey = null; S._aiMemPromise = null; }
    return mem;
  });
  S._aiMemPromise = wrapped;
  return wrapped;
}
function applyAiMemoryToState() {
  if (S._loading || !S.candles || !S.candles.length || !S.ind) return;
  S.chances = computeChances(S.candles, S.ind, S.scores, S.ai);
  S.tradePlan = buildTradePlan(S.candles, S.ind, S.scores, S.chances, S.ai);
  S.suggestions = makeSuggestions(S.candles, S.ind, S.scores, S.chances, S.tradePlan);
  renderChances();
  if (typeof renderLastCandles === 'function') renderLastCandles();
  renderSimpleView();
  if (typeof recalcPlan === 'function') { try { recalcPlan(); } catch (e) {} }
}
function syncAiMemory() {
  if (typeof fetch !== 'function' || S._loading || S.paused || !S.candles || S.candles.length < 90 || !S.ai || !S.ai.current) return Promise.resolve(null);
  // Server explicitly reported no KV binding: don't spam writes that can't persist.
  if (S._aiMemoryState && S._aiMemoryState.noKv) return Promise.resolve(null);
  if (S._aiMemPromise) return S._aiMemPromise.then(function () { return syncAiMemory(); });
  var mode = S.mode, symbol = S.symbol, tf = S.tf, key = aiMemoryKeyFor(mode, symbol, tf);
  var records = collectResolvedAiRecords(S.ai, 80);
  var model = buildAiMemoryModel(S.ai);
  var context = buildAiMemoryContext(S.ai);
  if (!records.length && !model && !context) return Promise.resolve(activeAiMemory());
  var lastT = records.length ? records[records.length - 1].t : 0;
  var sig = key + '|' + records.length + '|' + lastT + '|' + (model ? JSON.stringify(model) : '') + '|' + (context ? JSON.stringify({ regime: context.regime, pattern: context.pattern }) : '');
  if (S._aiSyncSig === sig) {
    // Identical payload already synced (or failed and backing off):
    // never re-POST — this loop burned 2 KV writes every poll per tab.
    if (!S._aiSyncFailed || Date.now() < (S._aiSyncNextAt || 0)) return Promise.resolve(activeAiMemory());
  }
  S._aiSyncSig = sig;
  S._aiSyncFailed = false;
  S._aiSyncNextAt = 0;
  var body = JSON.stringify({ mode: mode, symbol: symbol, tf: tf, records: records, model: model, context: context });
  return fetch('/api/mp-ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (!j || !j.ok) { S._aiSyncFailed = true; S._aiSyncNextAt = Date.now() + 45000; return null; }
      if (aiMemoryKeyFor(S.mode, S.symbol, S.tf) !== key) return null;
      S._aiMemoryState = { configured: !!j.configured, persisted: !!j.persisted, warning: j.warning || '', noKv: !j.configured };
      if (j.configured && j.memory) { S.aiMemory = j.memory; S._aiMemoryKey = key; return j.memory; }
      return null;
    })
    .catch(function () { S._aiSyncFailed = true; S._aiSyncNextAt = Date.now() + 45000; return null; })
    .then(function (mem) {
      if (mem && aiMemoryKeyFor(S.mode, S.symbol, S.tf) === key) applyAiMemoryToState();
      return mem;
    });
}
function queueAiMemorySync(delay) {
  if (S._aiSyncTimer) clearTimeout(S._aiSyncTimer);
  S._aiSyncTimer = setTimeout(function () {
    S._aiSyncTimer = null;
    if (!S._loading && S.candles && S.candles.length) syncAiMemory();
  }, delay == null ? 1400 : delay);
}


/* ---------- plain-English AI explanations (patterns + momentum) ---------- */
var AI_FEATURE_LABELS = {
  ret1: 'Last candle move', ret3: '3-candle move', ret5: '5-candle move', ret10: '10-candle move', ret20: '20-candle move',
  ret1Atr: 'Last move vs normal range', ret5Atr: '5-candle move vs normal range', ret20Atr: '20-candle move vs normal range',
  closeVsSma20: 'Price vs SMA 20', closeVsSma50: 'Price vs SMA 50', closeVsSma200: 'Price vs SMA 200', ema9Vs20: 'Short-term EMA trend',
  rsi: 'RSI level', rsiSlope3: 'RSI direction', rsiLow: 'Oversold RSI zone', rsiHigh: 'Overbought RSI zone',
  macdHist: 'MACD momentum', stoch: 'Stochastic level', bbPct: 'Bollinger band position', bbExt: 'Bollinger extreme',
  adx: 'Trend strength', atrPct: 'Volatility level', atrRegime: 'Volatility vs recent', volRatio: 'Volume vs average', obvSlope: 'Buying/selling volume flow',
  bodySigned: 'Candle body direction', closeLocation: 'Close position in range', wickReject: 'Wick rejection', streak: 'Win/loss streak',
  distHigh20: 'Near 20-bar high', distLow20: 'Near 20-bar low', rangePos: 'Position in 20-bar range', vwapDist: 'Price vs VWAP',
  hourSin: 'Time of day', hourCos: 'Time of day', dowSin: 'Day of week', dowCos: 'Day of week',
  patternSignal: 'Candlestick pattern context', volumeTrend: 'Volume trend (5 vs 20)', macdSlope: 'MACD momentum shift', adxSlope: 'Trend strength shift'
};
function aiDriverLabel(name) { return AI_FEATURE_LABELS[name] || name; }
function aiDriverList(drivers, max) {
  if (!drivers || !drivers.length) return [];
  var seen = {}, out = [];
  drivers.forEach(function (d) {
    var lab = aiDriverLabel(d.name);
    if (!seen[lab]) { seen[lab] = { label: lab, contrib: 0 }; out.push(seen[lab]); }
    seen[lab].contrib += (d.contrib || 0);
  });
  out.forEach(function (d) { d.contrib = Math.round(d.contrib * 100) / 100; });
  out.sort(function (a, b) { return Math.abs(b.contrib) - Math.abs(a.contrib); });
  return out.slice(0, max || 3);
}
function aiPlainDirection(p) {
  p = clamp(p == null ? 0.5 : p, 0, 1);
  var pc = Math.round(p * 100);
  if (pc >= 53) return { dir: 'up', pct: pc, text: 'leans UP (' + pc + '% chance higher)', short: 'leans UP (' + pc + '% chance higher)' };
  if (pc <= 47) return { dir: 'down', pct: 100 - pc, text: 'leans DOWN (' + (100 - pc) + '% chance lower)', short: 'leans DOWN (' + (100 - pc) + '% chance lower)' };
  return { dir: 'flat', pct: pc, text: 'no clear direction (' + pc + '% chance higher — basically a coin flip)', short: 'sees no clear direction (' + pc + '% chance higher, basically 50/50)' };
}
function aiPlainReliability(ai) {
  if (!ai || !ai.validation || !ai.validation.h1 || !ai.current) return null;
  var v = ai.validation.h1;
  var skill = v.brierSkill != null ? v.brierSkill : 0;
  var auc = v.auc != null ? v.auc : 0.5;
  var proven = !!(ai.current && ai.current.edge1);
  var acc = v.acc != null ? Math.round(v.acc) : null;
  var base = v.baseAcc != null ? Math.round(v.baseAcc) : null;
  var n = v.nVal || 0;
  var label = proven ? (skill >= 0.03 ? 'Good edge' : 'Small proven edge') : 'No proven edge';
  var note;
  if (acc != null && base != null) {
    note = 'Right ' + acc + '% vs ' + base + '% baseline over ' + n + ' unseen past candles. ';
    if (proven) {
      note += skill >= 0.03 ? 'A solid statistical edge — still odds, not certainty.' : 'A small statistical edge — still odds, not certainty.';
    } else if (acc <= base) {
      note += 'No better than guessing so far — treat its direction call as a coin flip.';
    } else {
      note += 'The edge is too small to trust yet — treat any lean as weak, not proven.';
    }
  } else note = 'Not enough history to test yet.';
  return { label: label, tone: proven ? 'good' : 'warn', proven: proven, acc: acc, base: base, n: n, skill: skill, auc: auc, samples: ai.samples1 || 0, note: note };
}
function aiMomentumRead(fc) {
  if (!fc) return null;
  var dir = fc.dir || 'flat';
  var label = dir === 'bull' ? 'Bullish' : dir === 'bear' ? 'Bearish' : 'Balanced';
  var scoreTxt = (fc.momentumScore > 0 ? '+' : '') + fc.momentumScore;
  var text;
  if (dir === 'bull') text = 'Buyers are in control — ' + fc.buyPressure + '% candle pressure vs ' + fc.sellPressure + '% (estimate, not order flow) (momentum ' + scoreTxt + '/100)';
  else if (dir === 'bear') text = 'Sellers are in control — ' + fc.sellPressure + '% candle pressure vs ' + fc.buyPressure + '% (estimate, not order flow) (momentum ' + scoreTxt + '/100)';
  else text = 'Buyers and sellers are about even — ' + fc.buyPressure + '% vs ' + fc.sellPressure + '% (momentum ' + scoreTxt + '/100)';
  return { dir: dir, label: label, text: text, score: fc.momentumScore };
}
function aiAgreement(fc, ai) {
  if (!ai || !ai.current) return null;
  var d1 = aiPlainDirection(ai.current.p1);
  var rel = aiPlainReliability(ai);
  if (!fc) return { state: 'mixed', text: 'AI ' + d1.text + ' for the next candle; momentum data is not available yet.' };
  var mom = fc.dir || 'flat';
  if (mom === 'flat' && d1.dir === 'flat') return { state: 'flat', text: 'Both momentum and AI are undecided right now — wait for a clearer candle.' };
  if (mom === 'flat') return { state: 'mixed', text: 'AI ' + d1.text + ' for the next candle, but momentum is balanced — no strong push either way.' };
  if (d1.dir === 'flat') return { state: 'mixed', text: 'Momentum is ' + (mom === 'bull' ? 'bullish' : 'bearish') + ', but AI sees no clear direction (basically 50/50) — momentum is the main clue.' };
  if ((mom === 'bull' && d1.dir === 'up') || (mom === 'bear' && d1.dir === 'down')) {
    return { state: 'same', text: 'Momentum and AI agree on ' + (mom === 'bull' ? 'UP' : 'DOWN') + '. ' + (rel && rel.proven ? 'AI has ' + (/^[aeiou]/i.test(rel.label) ? 'an ' : 'a ') + rel.label.toLowerCase() + ' behind it — still odds, not certainty.' : 'AI has no proven edge yet, so momentum is the stronger clue.') };
  }
  return { state: 'opposite', text: 'Momentum is ' + (mom === 'bull' ? 'bullish' : 'bearish') + ' while AI ' + d1.text + ' — they disagree, so no clear setup. Wait for confirmation.' };
}
function aiMomentumShort(ai, fc) {
  if (!ai || !ai.current) return '';
  var d1 = aiPlainDirection(ai.current.p1);
  var rel = aiPlainReliability(ai);
  var ag = aiAgreement(fc, ai);
  var trust = rel ? (rel.proven ? rel.label.toLowerCase() : 'no proven edge') : 'untested';
  var agTxt = '';
  if (ag) {
    if (ag.state === 'same') agTxt = ' — agrees with momentum' + (rel && rel.proven ? '' : ' (but momentum is the stronger clue)');
    else if (ag.state === 'opposite') agTxt = ' — conflicts with momentum, so no clear setup';
    else if (ag.state === 'flat') agTxt = ' — both are undecided';
    else if (!fc) agTxt = '';
    else agTxt = d1.dir === 'flat' ? ' — momentum is the main clue' : ' — momentum is balanced';
  }
  return 'AI ' + d1.short + ' (' + trust + ')' + agTxt + '.';
}
function renderAiPlainCard(fc, ai, nxt) {
  var box = $('lcAiCard');
  if (!box) return;
  if (!ai || !ai.current) {
    box.hidden = false;
    box.innerHTML = '<div class="ai-plain-head"><span class="ai-plain-title">🤖 AI in simple words</span></div>' +
      '<div class="ai-plain-empty muted">AI needs at least 90 candles on this timeframe to learn. Once enough history is loaded it will explain the pattern and momentum here in plain English.</div>';
    return;
  }
  var cur = ai.current, rel = aiPlainReliability(ai), mom = aiMomentumRead(fc), ag = aiAgreement(fc, ai);
  var d1 = aiPlainDirection(cur.p1), d5 = aiPlainDirection(cur.p5);
  var drivers = aiDriverList(cur.drivers, 3);
  var exp1 = cur.expPct1 != null ? '±' + Math.abs(cur.expPct1).toFixed(2) + '%' : '—';
  var exp5 = cur.expPct5 != null ? '±' + Math.abs(cur.expPct5).toFixed(2) + '%' : '—';
  var predTone = d1.dir === 'up' ? 'up' : d1.dir === 'down' ? 'dn' : 'flat';
  var momTone = fc && fc.dir === 'bull' ? 'up' : fc && fc.dir === 'bear' ? 'dn' : 'flat';
  var patternTxt = fc && fc.label ? 'Forming candle: <b>' + esc(fc.label) + '</b>. ' : '';
  var momTxt = mom ? esc(mom.text) + '.' : 'Momentum is not available yet.';
  var clueHtml = drivers.length
    ? drivers.map(function (d) { return '<span class="ai-clue ' + (d.contrib > 0 ? 'up' : 'dn') + '">' + (d.contrib > 0 ? '↑ pushes up' : '↓ pushes down') + ' · ' + esc(d.label) + '</span>'; }).join('')
    : '<span class="muted">No strong clue — signals are mixed.</span>';
  box.hidden = false;
  box.innerHTML =
    '<div class="ai-plain-head">' +
      '<span class="ai-plain-title">🤖 AI in simple words</span>' +
      '<span class="ai-pill ' + predTone + '">AI: ' + esc(d1.text) + '</span>' +
      (mom ? '<span class="ai-pill ' + momTone + '">Momentum: ' + esc(mom.label) + '</span>' : '') +
      (rel ? '<span class="ai-pill ' + (rel.proven ? 'up' : 'warn') + '">' + esc(rel.label) + '</span>' : '') +
    '</div>' +
    '<div class="ai-plain-grid">' +
      '<div class="ai-plain-row"><small>What AI expects</small><div>Next candle: <b>' + esc(d1.text) + '</b>. Typical move <b>' + exp1 + '</b> — over the next 5 candles: <b>' + esc(d5.text) + '</b> (typical move ' + exp5 + ').</div></div>' +
      '<div class="ai-plain-row"><small>Pattern &amp; momentum right now</small><div>' + patternTxt + momTxt + '</div></div>' +
      '<div class="ai-plain-row"><small>AI + momentum together</small><div>' + esc(ag ? ag.text : '—') + '</div></div>' +
      '<div class="ai-plain-row"><small>Why AI thinks this (main clues)</small><div class="ai-clues">' + clueHtml + '</div><div class="muted small" style="margin-top:4px">↑ pushes price up · ↓ pushes price down</div></div>' +
      '<div class="ai-plain-row"><small>How much to trust it</small><div><b>' + esc(rel ? rel.label : 'Untested') + '</b> — ' + esc(rel ? rel.note : '') + ' Trained on ' + (rel ? rel.samples : ai.samples1) + ' past candles.</div></div>' +
      '<div class="ai-plain-row"><small>Server memory (learned across visits)</small><div>' + esc(aiMemoryPlainText(activeAiMemory())) + (S.chances && S.chances.memory && S.chances.memory.applied ? ' <b>Applied to next-candle odds: ' + (S.chances.memory.adjPp >= 0 ? '+' : '') + S.chances.memory.adjPp + ' pp calibration trim.</b>' : '') + '</div></div>' +
      (S.mode === 'stock' ? '<div class="ai-plain-row"><small>Before you invest</small><div>AI reads price, volume and headlines only — it cannot verify <b>fundamentals, valuation, governance, taxes or your personal suitability</b>. Open the <b>✅ Before You Invest</b> tab for the full stock checklist.</div></div>' : '') +
    '</div>';
}

/* ---------- last candles + zero-lookahead next-candle predictions ---------- */
function predictCandleAt(candles, ind, i, patByIdx) {
  var c = candles[i];
  var parts = candleParts(c);
  var score = 0;
  var why = [];

  // 1. Classic pattern strictly ending at bar i (uses only i-2..i)
  var pat = patByIdx[i];
  if (pat) {
    if (pat.dir === 'bullish') { score += 2.2; why.push(pat.name); }
    else if (pat.dir === 'bearish') { score -= 2.2; why.push(pat.name); }
    else { why.push(pat.name); }
  }

  // 2. Candle body & wick rejection
  if (parts.range > 0) {
    var bodyRatio = parts.body / parts.range;
    var loRatio = parts.loWick / parts.range;
    var upRatio = parts.upWick / parts.range;
    if (loRatio >= 0.45 && loRatio > upRatio + 0.12) { score += 1.2; why.push('lower wick reject'); }
    else if (upRatio >= 0.45 && upRatio > loRatio + 0.12) { score -= 1.2; why.push('upper wick reject'); }
    else if (bodyRatio >= 0.65) {
      if (parts.bull) { score += 1.0; why.push('strong green body'); }
      else if (parts.bear) { score -= 1.0; why.push('strong red body'); }
    }
  }

  // 3. Volume ratio vs trailing 20 candles (strictly <= i)
  var vStart = Math.max(0, i - 19), vSum = 0, vCnt = 0;
  for (var vk = vStart; vk <= i; vk++) {
    if (candles[vk].v > 0) { vSum += candles[vk].v; vCnt++; }
  }
  var volAvg = vCnt > 0 ? vSum / vCnt : 0;
  var volRatio = volAvg > 0 && c.v > 0 ? c.v / volAvg : null;

  // 4. RSI(14) at bar i
  var rsiArr = (ind && ind.rsi) || [];
  var rsi = rsiArr[i];
  if (rsi != null && isFinite(rsi)) {
    if (rsi < 32) { score += 1.1; why.push('RSI ' + Math.round(rsi) + ' oversold'); }
    else if (rsi > 68) { score -= 1.1; why.push('RSI ' + Math.round(rsi) + ' overbought'); }
    else if (rsi >= 54) { score += 0.45; }
    else if (rsi <= 46) { score -= 0.45; }
  }

  // 5. Price vs EMA20 (or SMA20) trend alignment
  var emaArr = (ind && ind.ema20) || [];
  var smaArr = (ind && ind.sma20) || [];
  var ma = emaArr[i] != null ? emaArr[i] : smaArr[i];
  if (ma != null && isFinite(ma) && ma > 0) {
    if (c.c > ma) score += 0.65;
    else if (c.c < ma) score -= 0.65;
  }

  // 6. MACD histogram momentum slope (strictly <= i)
  var histArr = (ind && ind.macd && ind.macd.hist) || [];
  if (i > 0 && histArr[i] != null && histArr[i - 1] != null) {
    if (histArr[i] > histArr[i - 1]) score += 0.55;
    else if (histArr[i] < histArr[i - 1]) score -= 0.55;
  }

  // Volume boosts conviction slightly in direction of current score
  if (volRatio != null && volRatio >= 1.25 && Math.abs(score) > 0.2) {
    score *= 1.15;
    why.push(volRatio.toFixed(1) + '× vol');
  }

  // Calibrated directional band (honest range: 50%–65%)
  var absS = Math.abs(score);
  var predDir = absS < 0.45 ? 'FLAT' : (score > 0 ? 'UP' : 'DOWN');
  var confidence = predDir === 'FLAT' ? 50 : Math.min(65, Math.round(52 + absS * 4)); // honest cap, same as AI odds

  var atrArr = (ind && ind.atr) || [];
  var atr = (atrArr[i] != null && isFinite(atrArr[i]) && atrArr[i] > 0) ? atrArr[i] : Math.max(c.h - c.l, c.c * 0.005);
  var dirSign = predDir === 'UP' ? 1 : predDir === 'DOWN' ? -1 : 0;
  var targetClose = c.c + dirSign * Math.min(1.0, 0.35 + absS * 0.1) * atr;
  var rangeLo = c.c - 0.85 * atr;
  var rangeHi = c.c + 0.85 * atr;
  if (rangeLo < 0) rangeLo = 0;

  var shape = parts.range > 0 && parts.body / parts.range < 0.1 ? 'DOJI' : (parts.bull ? 'BULL' : parts.bear ? 'BEAR' : 'FLAT');
  var pctMove = c.o > 0 ? ((c.c - c.o) / c.o) * 100 : 0;

  return {
    parts: parts,
    shape: shape,
    pctMove: pctMove,
    volRatio: volRatio,
    score: score,
    predDir: predDir,
    confidence: confidence,
    reason: why.length ? why.slice(0, 3).join(' · ') : (predDir === 'UP' ? 'trend & momentum up' : predDir === 'DOWN' ? 'trend & momentum down' : 'balanced candle'),
    pattern: pat ? pat.name : '',
    patternDir: pat ? pat.dir : '',
    targetClose: targetClose,
    rangeLo: rangeLo,
    rangeHi: rangeHi,
    atr: atr
  };
}

function analyzeRecentCandles(candles, ind, tf, count, patterns, ai) {
  var n = candles ? candles.length : 0;
  if (!n) return { rows: [], nextCandle: null, accuracy: { evaluated: 0, hits: 0, misses: 0, totalClosed: 0, rate: null } };
  var limit = Math.min(n, count || 12);
  var start = Math.max(0, n - limit);

  // Build pattern lookup strictly per bar index (no future candles read)
  var patList = patterns;
  if (!patList) {
    var off = Math.max(0, n - 50);
    patList = detectPatterns(candles.slice(off), 50).map(function (p) {
      return { idx: p.idx + off, t: p.t, name: p.name, dir: p.dir, desc: p.desc };
    });
  }
  var patByIdx = {};
  (patList || []).forEach(function (p) {
    if (!patByIdx[p.idx] || p.dir !== 'neutral') patByIdx[p.idx] = p;
  });

  var rows = [];
  var hits = 0, misses = 0, evaluated = 0, totalClosed = 0, noCalls = 0;
  // If the newest candle is still forming, the previous row's prediction is
  // only provisional (it is marking a live, unclosed candle) and must stay
  // out of the closed hit/miss record until the candle actually closes.
  var lastBarForming = n > 0 && candleCloseTime(candles[n - 1].t, tf) > Date.now();
  for (var i = n - 1; i >= start; i--) {
    var c = candles[i];
    var isLive = (i === n - 1);
    var openTime = c.t;
    var closeTime = candleCloseTime(c.t, tf);
    var pred = predictCandleAt(candles, ind, i, patByIdx);
    // AI upgrade: closed rows use the walk-forward validation model (trained
    // only on older data — genuinely out-of-sample); the live forming candle
    // uses the final model trained on all labelled history.
    var aiP = null, aiModelTag = null;
    if (ai) {
      if (!isLive && ai.valPred && ai.valPred[i] != null) { aiP = ai.valPred[i] * 100; aiModelTag = 'AI·OOS'; }
      else if (isLive && ai.current) { aiP = ai.current.p1 * 100; aiModelTag = 'AI'; }
    }
    if (aiP != null && isFinite(aiP)) {
      // Use the same 53/47 plain-English band as the AI card so a 51% "coin flip"
      // is never shown as a directional UP/DOWN prediction in the table.
      var aiPlain = aiPlainDirection(aiP / 100);
      var aDir = aiPlain.dir === 'up' ? 'UP' : aiPlain.dir === 'down' ? 'DOWN' : 'FLAT';
      var aSign = aDir === 'UP' ? 1 : aDir === 'DOWN' ? -1 : 0;
      var aConf = aDir === 'FLAT' ? 50 : aiPlain.pct;
      var aTarget = null;
      var swing = !isLive && ai.valSwing && ai.valSwing[i] != null ? ai.valSwing[i]
        : (isLive && ai.current && ai.current.swingAtr1 != null ? ai.current.swingAtr1 : null);
      if (aSign !== 0) {
        var basePx = (isLive && i > 0) ? candles[i - 1].c : c.c; // live AI call is vs last closed close
        if (swing != null) aTarget = basePx + aSign * clamp(swing, 0.35, 1.6) * pred.atr;
        else aTarget = basePx + aSign * clamp(Math.abs(aiP - 50) / 30, 0.35, 1.2) * pred.atr;
      }
      pred = Object.assign({}, pred, {
        predDir: aDir, confidence: aConf, targetClose: aTarget,
        reason: aiModelTag + ': ' + aiPlain.text + (pred.pattern ? ' · ' + pred.pattern : ''),
        aiP: Math.round(aiP), model: aiModelTag
      });
    }

    var outcome = 'PENDING';
    var actualDir = null;
    var actualPct = null;
    var actualNextTime = null;
    if (!isLive && i + 1 < n) {
      var nxt = candles[i + 1];
      actualNextTime = nxt.t;
      actualPct = c.c > 0 ? ((nxt.c - c.c) / c.c) * 100 : 0;
      actualDir = Math.abs(actualPct) < 0.005 ? 'FLAT' : (nxt.c > c.c ? 'UP' : 'DOWN');
      if (i === n - 2 && lastBarForming) {
        // Outcome candle is still open: report the move so far, but do not
        // score it as HIT/MISS yet.
        outcome = 'FORMING';
      } else {
        totalClosed++;
        if (actualDir === 'FLAT') {
          outcome = 'FLAT';
        } else if (pred.predDir === 'FLAT') {
          // A no-call is not a FLAT prediction and not a hit/miss — show what actually happened.
          outcome = 'NO_CALL';
          noCalls++;
        } else if (pred.predDir === actualDir) {
          outcome = 'HIT';
          hits++;
          evaluated++;
        } else {
          outcome = 'MISS';
          misses++;
          evaluated++;
        }
      }
    }

    rows.push({
      idx: i,
      ago: n - 1 - i,
      isLive: isLive,
      openTime: openTime,
      closeTime: closeTime,
      o: c.o, h: c.h, l: c.l, c: c.c, v: c.v,
      volRatio: pred.volRatio,
      pctMove: pred.pctMove,
      shape: pred.shape,
      pattern: pred.pattern,
      patternDir: pred.patternDir,
      predDir: pred.predDir,
      confidence: pred.confidence,
      aiP: pred.aiP != null ? pred.aiP : null,
      model: pred.model || 'RULE',
      reason: pred.reason,
      targetClose: pred.targetClose,
      rangeLo: pred.rangeLo,
      rangeHi: pred.rangeHi,
      actualDir: actualDir,
      actualPct: actualPct,
      actualNextTime: actualNextTime,
      outcome: outcome
    });
  }

  var liveRow = rows[0];
  var nextOpen = liveRow.closeTime;
  var nextClose = candleCloseTime(nextOpen, tf);
  var nextCandle = {
    openTime: nextOpen,
    closeTime: nextClose,
    formingCloseTime: liveRow.closeTime,
    predDir: liveRow.predDir,
    confidence: liveRow.confidence,
    targetClose: liveRow.targetClose,
    rangeLo: liveRow.rangeLo,
    rangeHi: liveRow.rangeHi,
    reason: liveRow.reason,
    pattern: liveRow.pattern,
    aiP: liveRow.aiP != null ? liveRow.aiP : null,
    model: liveRow.model || 'RULE',
    aiValidation: ai && ai.validation ? {
      acc: ai.validation.h1.acc, baseAcc: ai.validation.h1.baseAcc,
      brierSkill: ai.validation.h1.brierSkill, auc: ai.validation.h1.auc,
      proven: !!(ai.current && ai.current.edge1),
      nVal: ai.validation.h1.nVal, samples: ai.samples1
    } : null
  };

  return {
    rows: rows,
    nextCandle: nextCandle,
    accuracy: {
      evaluated: evaluated,
      hits: hits,
      misses: misses,
      noCalls: noCalls,
      totalClosed: totalClosed,
      rate: evaluated > 0 ? Math.round((hits / evaluated) * 100) : null,
      aiValidation: ai && ai.validation ? {
        acc: ai.validation.h1.acc, baseAcc: ai.validation.h1.baseAcc,
        brierSkill: ai.validation.h1.brierSkill, auc: ai.validation.h1.auc,
        proven: !!(ai.current && ai.current.edge1),
        nVal: ai.validation.h1.nVal, samples: ai.samples1
      } : null
    }
  };
}

function describeFormingCandle(candles, tf, patByIdx, nowMs) {
  if (!candles || !candles.length) return null;
  var idx = candles.length - 1;
  var c = candles[idx];
  var prev = idx > 0 ? candles[idx - 1] : null;
  var parts = candleParts(c);
  var now = nowMs != null ? nowMs : Date.now();
  var openTime = c.t;
  var closeTime = candleCloseTime(c.t, tf);
  var dur = Math.max(1000, closeTime - openTime);
  var elapsed = Math.max(0, Math.min(dur, now - openTime));
  var pctElapsed = Math.round((elapsed / dur) * 100);

  // Average trailing 20-bar range & volume (strictly closed bars before current)
  var rSum = 0, rCnt = 0, vSum = 0, vCnt = 0;
  var start = Math.max(0, idx - 20);
  for (var k = start; k < idx; k++) {
    var rg = candles[k].h - candles[k].l;
    if (rg > 0) { rSum += rg; rCnt++; }
    if (candles[k].v > 0) { vSum += candles[k].v; vCnt++; }
  }
  var avgRange = rCnt > 0 ? rSum / rCnt : parts.range;
  var rangeVsAvg = (avgRange > 0 && parts.range > 0) ? (parts.range / avgRange) : null;
  var avgVol = vCnt > 0 ? vSum / vCnt : 0;
  var frac = Math.max(0.15, elapsed / dur);
  var paceVolRatio = (avgVol > 0 && c.v > 0) ? (c.v / (avgVol * frac)) : null;

  var bodyPct = parts.range > 0 ? Math.round((parts.body / parts.range) * 100) : 0;
  var upWickPct = parts.range > 0 ? Math.round((parts.upWick / parts.range) * 100) : 0;
  var loWickPct = parts.range > 0 ? Math.round((parts.loWick / parts.range) * 100) : 0;
  var clvPct = parts.range > 0 ? Math.round(((c.c - c.l) / parts.range) * 100) : 50;

  // Momentum score (-100 .. +100)
  var dirSign = parts.bull ? 1 : parts.bear ? -1 : 0;
  var raw = dirSign * (bodyPct * 0.55) + (loWickPct - upWickPct) * 0.45 + (clvPct - 50) * 0.65;
  if (rangeVsAvg != null && rangeVsAvg >= 1.25) raw *= Math.min(1.35, 0.9 + rangeVsAvg * 0.2);
  var momentumScore = Math.max(-100, Math.min(100, Math.round(raw)));
  // Honest pressure estimate: a tiny candle (range far below average) must stay
  // near 50/50 instead of showing 90%+ buyers on a 1-2 point move.
  var sizeFactor = rangeVsAvg == null ? 0.5 : Math.max(0.08, Math.min(1, rangeVsAvg));
  var buyPressure = Math.max(15, Math.min(85, Math.round(50 + (momentumScore / 2) * 0.7 * sizeFactor)));
  var sellPressure = 100 - buyPressure;
  var dir = momentumScore >= 12 ? 'bull' : momentumScore <= -12 ? 'bear' : 'flat';

  // Detect what pattern the live candle is building right now
  var pat = patByIdx && patByIdx[idx];
  var label = 'Balanced / Choppy';
  if (parts.range <= 0) {
    label = 'Flat / Waiting for tick';
  } else if (bodyPct >= 78 && (upWickPct + loWickPct) <= 22) {
    label = parts.bull ? 'Bullish Marubozu building' : 'Bearish Marubozu building';
  } else if (prev && parts.bull && prev.c < prev.o && c.c >= prev.o && c.o <= prev.c) {
    label = 'Bullish Engulfing in making';
  } else if (prev && parts.bear && prev.c > prev.o && c.o >= prev.c && c.c <= prev.o) {
    label = 'Bearish Engulfing in making';
  } else if (bodyPct <= 14 && loWickPct >= 55 && upWickPct <= 22) {
    label = 'Dragonfly / Hammer forming';
  } else if (bodyPct <= 14 && upWickPct >= 55 && loWickPct <= 22) {
    label = 'Gravestone / Shooting Star forming';
  } else if (loWickPct >= 48 && loWickPct > upWickPct + 14) {
    label = 'Hammer / Buyer Rejection forming';
  } else if (upWickPct >= 48 && upWickPct > loWickPct + 14) {
    label = 'Shooting Star / Seller Rejection forming';
  } else if (bodyPct <= 12) {
    label = 'Indecision Doji forming';
  } else if (pat && pat.name) {
    label = pat.name + ' forming';
  } else if (momentumScore >= 45) {
    label = (rangeVsAvg && rangeVsAvg >= 1.4) ? 'Strong Bullish Breakout Push' : 'Strong Bullish Momentum';
  } else if (momentumScore <= -45) {
    label = (rangeVsAvg && rangeVsAvg >= 1.4) ? 'Strong Bearish Breakdown Push' : 'Strong Bearish Momentum';
  } else if (parts.bull) {
    label = 'Mild Bullish Drift';
  } else if (parts.bear) {
    label = 'Mild Bearish Drift';
  }

  // Mini candlestick geometry (% inside the 8px..100px vertical track)
  var bodyTopPct = 46;
  var bodyHeightPct = 8;
  var pricePct = 50;
  if (parts.range > 0) {
    var bodyHi = Math.max(c.o, c.c);
    var bodyLo = Math.min(c.o, c.c);
    bodyTopPct = ((c.h - bodyHi) / parts.range) * 100;
    bodyHeightPct = Math.max(4, ((bodyHi - bodyLo) / parts.range) * 100);
    pricePct = ((c.h - c.c) / parts.range) * 100;
  }

  var pctMove = c.o > 0 ? ((c.c - c.o) / c.o) * 100 : 0;

  return {
    openTime: openTime, closeTime: closeTime, dur: dur, elapsed: elapsed, pctElapsed: pctElapsed,
    o: c.o, h: c.h, l: c.l, c: c.c, v: c.v, pctMove: pctMove,
    bodyPct: bodyPct, upWickPct: upWickPct, loWickPct: loWickPct, clvPct: clvPct,
    rangeVsAvg: rangeVsAvg, paceVolRatio: paceVolRatio,
    momentumScore: momentumScore, buyPressure: buyPressure, sellPressure: sellPressure,
    dir: dir, label: label,
    bodyTopPct: Math.max(0, Math.min(96, bodyTopPct)),
    bodyHeightPct: Math.max(4, Math.min(100, bodyHeightPct)),
    pricePct: Math.max(2, Math.min(98, pricePct))
  };
}

function renderLastCandles() {
  var box = $('lastCandlesBox');
  if (!box) return;
  if (!S.candles || !S.candles.length) {
    box.innerHTML = '<span class="muted small">Load a symbol to see the last candles and their predictions with exact timings.</span>';
    var noAi = $('lcAiCard'); if (noAi) { noAi.hidden = true; noAi.innerHTML = ''; }
    S._lastCandleData = null;
    return;
  }
  // Was `pos.cur`/`sameSymbol` copied from checkPosition — neither exists in
  // this scope, so renderLastCandles threw ReferenceError on every tick and
  // the last-candles/prediction panel (and applyLiveTick's tail) froze.
  var cur = (S.meta && S.meta.currency) || '';
  var res = analyzeRecentCandles(S.candles, S.ind, S.tf, 12, S.patterns, S.ai);
  var patMap = {};
  (S.patterns || []).forEach(function (p) { if (!patMap[p.idx] || p.dir !== 'neutral') patMap[p.idx] = p; });
  var now = Date.now();
  var fc = describeFormingCandle(S.candles, S.tf, patMap, now);
  res.forming = fc;
  S._lastCandleData = res;
  renderAiPlainCard(fc, S.ai, res.nextCandle);
  var nxt = res.nextCandle;
  var acc = res.accuracy;

  var dirCls = nxt.predDir === 'UP' ? 'up' : nxt.predDir === 'DOWN' ? 'dn' : '';
  var dirTxt = (nxt.predDir === 'UP' ? 'BULLISH ▲ (' + nxt.confidence + '%)' : nxt.predDir === 'DOWN' ? 'BEARISH ▼ (' + nxt.confidence + '%)' : 'NO CALL ◆ (coin flip)') + (nxt.model && nxt.model.indexOf('AI') === 0 ? ' · 🤖 AI' : '');
  var liveLeft = fmtCountdown(nxt.formingCloseTime - now);

  var accText = acc.evaluated > 0
    ? '<b>' + acc.hits + ' / ' + acc.evaluated + ' matched (' + acc.rate + '%)</b> on directional calls' + (acc.noCalls ? ' · ' + acc.noCalls + ' coin-flip no-calls' : '')
    : 'No directional calls yet' + (acc.noCalls ? ' (' + acc.noCalls + ' coin-flip no-calls)' : '');
  if (acc.aiValidation) accText = '🤖 <b>AI check on ' + acc.aiValidation.nVal + ' unseen past candles: ' + acc.aiValidation.acc + '% right vs ' + acc.aiValidation.baseAcc + '% baseline</b> · ' + accText;

  var aiMomHtml = (S.ai && S.ai.current) ? '<div class="lc-ai-mom">🤖 <b>AI momentum read:</b> ' + esc(aiMomentumShort(S.ai, fc)) + '</div>' : '';
  var aiNextSpan = '';
  if (nxt.aiValidation && S.ai && S.ai.current) {
    var aiNextRel = aiPlainReliability(S.ai);
    var aiNextDir = aiPlainDirection(S.ai.current.p1);
    aiNextSpan = '<span>🤖 AI: <b>' + esc(aiNextDir.text) + '</b>' + (aiNextRel ? ' · ' + esc(aiNextRel.label.toLowerCase()) + (aiNextRel.acc != null && aiNextRel.base != null ? ' (right ' + aiNextRel.acc + '% vs ' + aiNextRel.base + '% baseline on ' + aiNextRel.n + ' unseen past candles)' : '') : '') + '</span>';
  } else if (nxt.aiValidation) {
    aiNextSpan = '<span>🤖 AI: <b>' + (nxt.aiP != null ? nxt.aiP + '% up' : '—') + '</b></span>';
  }
  var fcHtml = '';
  if (fc) {
    var rangeBadge = fc.rangeVsAvg != null
      ? fc.rangeVsAvg.toFixed(2) + '× avg' + (fc.rangeVsAvg >= 1.4 ? ' ⚡' : '')
      : '—';
    var volPace = fc.paceVolRatio != null ? fc.paceVolRatio.toFixed(2) + '× pace' : '—';
    var scoreTxt = (fc.momentumScore > 0 ? '+' : '') + fc.momentumScore;
    var scoreCls = fc.dir === 'bull' ? 'up' : fc.dir === 'bear' ? 'dn' : '';
    var topPx = (8 + fc.bodyTopPct * 0.84).toFixed(1);
    var hPx = Math.max(4, fc.bodyHeightPct * 0.84).toFixed(1);
    var tickPx = (8 + fc.pricePct * 0.84).toFixed(1);
    fcHtml =
      '<div class="lc-forming ' + fc.dir + '" id="lcFormingCard">' +
        '<div class="lc-candle-viz" title="Live forming candle shape (unconfirmed)">' +
          '<div class="lc-candle-wick"></div>' +
          '<div class="lc-candle-body" style="top:' + topPx + '%;height:' + hPx + '%"></div>' +
          '<div class="lc-candle-tick" style="top:' + tickPx + '%"></div>' +
        '</div>' +
        '<div class="lc-forming-main">' +
          '<div class="lc-forming-top">' +
            '<div class="lc-forming-title">⚡ Momentum Candle (In the Making): <span class="' + scoreCls + '">' + esc(fc.label) + '</span> <span class="lc-badge live">UNCONFIRMED</span></div>' +
            '<span class="lc-countdown" id="lcFormingCd">' + liveLeft + ' left</span>' +
          '</div>' +
          '<div class="lc-mom-barwrap">' +
            '<div class="lc-mom-labels">' +
              '<span class="up"><b>' + fc.buyPressure + '%</b> Buy pressure*</span>' +
              '<span>Momentum: <b class="' + scoreCls + '">' + scoreTxt + '</b> / 100 · Move <b>' + fmtPct(fc.pctMove, true) + '</b></span>' +
              '<span class="dn"><b>' + fc.sellPressure + '%</b> Sell pressure*</span>' +
            '</div>' +
            '<div class="lc-mom-track">' +
              '<div class="lc-mom-fill-buy" style="width:' + fc.buyPressure + '%"></div>' +
              '<div class="lc-mom-fill-sell" style="width:' + fc.sellPressure + '%"></div>' +
            '</div>' +
            aiMomHtml +
          '</div>' +
          '<div class="lc-forming-stats">' +
            '<div>Open → Live<b>' + esc(fmtPrice(fc.o, cur)) + ' → ' + esc(fmtPrice(fc.c, cur)) + '</b></div>' +
            '<div>Body / Wicks<b>' + fc.bodyPct + '% · ↑' + fc.upWickPct + '% · ↓' + fc.loWickPct + '%</b></div>' +
            '<div>Close Pos (CLV)<b>' + fc.clvPct + '% from low</b></div>' +
            '<div>Range / Vol Pace<b>' + rangeBadge + ' · ' + volPace + '</b></div>' +
          '</div>' +
          '<div class="lc-prog-wrap">' +
            '<span>' + fmtHms(fc.openTime) + '</span>' +
            '<div class="lc-prog-track"><div class="lc-prog-fill" id="lcFormingBar" style="width:' + fc.pctElapsed + '%"></div></div>' +
            '<span id="lcFormingPct">' + fc.pctElapsed + '%</span>' +
            '<span>' + fmtHms(fc.closeTime) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  var rowsHtml = res.rows.map(function (r) {
    var tag = r.isLive ? '<span class="lc-badge live">LIVE</span>' : '<span class="muted">-' + r.ago + '</span>';
    var shapeBadge = r.shape === 'BULL'
      ? '<span class="lc-badge up">BULL ' + fmtPct(r.pctMove, true) + '</span>'
      : r.shape === 'BEAR'
        ? '<span class="lc-badge dn">BEAR ' + fmtPct(r.pctMove, true) + '</span>'
        : '<span class="lc-badge flat">' + r.shape + ' ' + fmtPct(r.pctMove, true) + '</span>';
    var predBadge = r.predDir === 'UP'
      ? '<span class="lc-badge up">NEXT UP ▲ ' + r.confidence + '%</span>'
      : r.predDir === 'DOWN'
        ? '<span class="lc-badge dn">NEXT DOWN ▼ ' + r.confidence + '%</span>'
        : '<span class="lc-badge flat">NO CALL ◆ 50/50</span>';
    var actualHtml;
    if (r.isLive) {
      actualHtml = '<span class="lc-badge live" id="lcLiveCountdown">⏳ ' + liveLeft + '</span><small class="lc-reason">Forms next candle</small>';
    } else if (r.outcome === 'HIT') {
      actualHtml = '<span class="lc-hit">✓ HIT (' + fmtPct(r.actualPct, true) + ')</span><small class="lc-reason">at ' + fmtHms(r.actualNextTime) + '</small>';
    } else if (r.outcome === 'MISS') {
      actualHtml = '<span class="lc-miss">✗ MISS (' + fmtPct(r.actualPct, true) + ')</span><small class="lc-reason">at ' + fmtHms(r.actualNextTime) + '</small>';
    } else if (r.outcome === 'NO_CALL') {
      var actArrow = r.actualPct > 0 ? '▲' : r.actualPct < 0 ? '▼' : '•';
      actualHtml = '<span class="lc-flat">— No call · actual ' + actArrow + ' ' + fmtPct(r.actualPct, true) + '</span><small class="lc-reason">at ' + fmtHms(r.actualNextTime) + '</small>';
    } else if (r.outcome === 'FORMING') {
      var formArrow = r.actualPct > 0 ? '▲' : r.actualPct < 0 ? '▼' : '•';
      actualHtml = '<span class="lc-badge live">FORMING</span><small class="lc-reason">So far ' + formArrow + ' ' + fmtPct(r.actualPct, true) + ' · not counted until close</small>';
    } else {
      actualHtml = '<span class="lc-flat">• FLAT (' + fmtPct(r.actualPct, true) + ')</span><small class="lc-reason">at ' + fmtHms(r.actualNextTime) + '</small>';
    }
    var patLine = r.pattern ? '<small class="lc-reason" style="color:var(--tx);font-weight:700">' + esc(r.pattern) + '</small>' : '';
    var volLine = r.volRatio != null ? '<small class="lc-reason">Vol ' + r.volRatio.toFixed(2) + '× avg</small>' : '';
    var estTxt = r.targetClose != null ? 'Est: ' + esc(fmtPrice(r.targetClose, cur)) + ' · ' : '';
    return '<tr class="' + (r.isLive ? 'lc-row-live' : '') + '">' +
      '<td>' + tag + '</td>' +
      '<td class="lc-time"><b>' + fmtCandleWindow(r.openTime, r.closeTime) + '</b></td>' +
      '<td class="lc-ohlc">' + shapeBadge + '<br>O <b>' + esc(fmtPrice(r.o, cur)) + '</b> · C <b>' + esc(fmtPrice(r.c, cur)) + '</b><br>H ' + esc(fmtPrice(r.h, cur)) + ' · L ' + esc(fmtPrice(r.l, cur)) + '</td>' +
      '<td>' + (patLine || '<span class="muted small">Price action</span>') + volLine + '</td>' +
      '<td>' + predBadge + '<small class="lc-reason">' + estTxt + esc(r.reason) + '</small></td>' +
      '<td>' + actualHtml + '</td>' +
      '</tr>';
  }).join('');

  box.innerHTML =
    fcHtml +
    '<div class="lc-nextcard ' + dirCls + '">' +
      '<div class="lc-nexttop">' +
        '<div class="lc-nexttitle">🔮 Upcoming Candle Prediction: <span class="' + dirCls + '">' + dirTxt + '</span></div>' +
        '<span class="lc-countdown" id="lcNextCountdown">Closes in ' + liveLeft + '</span>' +
      '</div>' +
      '<div class="lc-nextmeta">' +
        '<span>Next candle window: <b>' + fmtCandleWindow(nxt.openTime, nxt.closeTime) + '</b></span>' +
        '<span>Est. close: <b>' + (nxt.targetClose != null ? esc(fmtPrice(nxt.targetClose, cur)) : '— (coin-flip call)') + '</b></span>' +
        '<span>Expected range: <b>' + esc(fmtPrice(nxt.rangeLo, cur)) + ' – ' + esc(fmtPrice(nxt.rangeHi, cur)) + '</b></span>' +
        '<span>Driver: <b>' + esc(nxt.reason) + '</b></span>' +
        aiNextSpan +
      '</div>' +
    '</div>' +
    '<div class="lc-summary">' +
      '<span>Last ' + res.rows.length + ' candles (' + esc(S.tf.toUpperCase()) + ') · ' + accText + '</span>' +
      '<span>Now: <b id="lcLiveClock">' + fmtHms(now) + '</b></span>' +
    '</div>' +
    '<div class="lc-tablewrap"><table class="lc-table">' +
      '<thead><tr><th>#</th><th>Timing (HH:MM:SS)</th><th>Candle &amp; OHLC</th><th>Pattern / Vol</th><th>Prediction (Next Bar)</th><th>Actual Outcome</th></tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody>' +
    '</table></div>' +
    '<p class="lc-foot">Predictions at each closed candle use strictly data available up to that candle (no lookahead). Live forming candle is unconfirmed until close. Statistical guidance only — not financial advice.</p>';
  updateLiveCountdowns();
}

function updateLiveCountdowns() {
  var data = S._lastCandleData;
  var now = Date.now();
  var clockEl = $('lcLiveClock');
  if (clockEl) clockEl.textContent = fmtHms(now);
  if (!data || !data.nextCandle) return;
  var rem = data.nextCandle.formingCloseTime - now;
  var label = fmtCountdown(rem);
  var topCd = $('lcNextCountdown');
  if (topCd) topCd.textContent = rem > 0 ? 'Closes in ' + label : 'Candle closing · ' + fmtHms(now);
  var rowCd = $('lcLiveCountdown');
  if (rowCd) rowCd.textContent = rem > 0 ? '⏳ ' + label : '⏳ Refreshing';
  var fCd = $('lcFormingCd');
  if (fCd) fCd.textContent = rem > 0 ? label + ' left' : 'Closing…';
  if (data.forming) {
    var pct = Math.max(0, Math.min(100, Math.round(((now - data.forming.openTime) / data.forming.dur) * 100)));
    var fBar = $('lcFormingBar');
    if (fBar) fBar.style.width = pct + '%';
    var fPct = $('lcFormingPct');
    if (fPct) fPct.textContent = pct + '%';
  }
  var sNextRow = $('simpleNextRow');
  var sNext = $('simpleNextTime');
  if (sNextRow && sNext) {
    sNextRow.hidden = false;
    var dirArrow = data.nextCandle.predDir === 'UP' ? '▲ UP' : data.nextCandle.predDir === 'DOWN' ? '▼ DOWN' : '◆ NO CALL';
    var nOpen = data.nextCandle.openTime, nClose = data.nextCandle.closeTime;
    var openTxt = fmtHms(nOpen), closeTxt = fmtHms(nClose);
    // daily/weekly candles close on a different date at the same clock time — show the date so it is not "05:30 → 05:30"
    if (new Date(nOpen).toDateString() !== new Date(nClose).toDateString()) {
      closeTxt = new Date(nClose).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }) + ' IST';
    }
    sNext.textContent = openTxt + ' → ' + closeTxt + ' · ' + dirArrow + ' (' + data.nextCandle.confidence + '%) · ' + (rem > 0 ? label + ' left' : 'closing now');
  }
}
function levelKey() { return S.mode + '|' + S.symbol + '|' + S.tf; }
function isNifty50() {
  return S.symbol === '^NSEI' || /nifty\s*50/i.test((S.meta && S.meta.name) || '');
}
function getDailyContext() {
  var dc = S.dailyContext;
  if (dc && dc.key === S.mode + '|' + S.symbol && dc.candles && dc.candles.length) return dc.candles;
  if (S.tf === '1d' && S.candles.length) return S.candles;
  return null;
}
/* Fetch daily candles in the background for intraday/weekly/monthly charts so
   Nifty pivots, CPR and PDH/PDL always come from the previous completed day. */
function ensureDailyContext() {
  var key = S.mode + '|' + S.symbol;
  if (S.tf === '1d') { S.dailyContext = { key: key, candles: S.candles, at: Date.now() }; return; }
  var dc = S.dailyContext;
  if (dc && dc.key === key && dc.candles && dc.candles.length && Date.now() - (dc.at || 0) < 5 * 60 * 1000) return;
  if (S._dailyLoading === key) return;
  S._dailyLoading = key;
  loadCandles(S.mode, S.symbol, '1d', { background: true }).then(function (d) {
    if (S._dailyLoading === key) S._dailyLoading = null;
    if (!d || !d.candles || d.candles.length < 2) return;
    if ((S.mode + '|' + S.symbol) !== key) return;
    S.dailyContext = { key: key, candles: d.candles, at: Date.now() };
    if (S.candles.length) { renderLevels(); drawChart(); if (S.simpleView) renderSimpleView(); }
  }).catch(function () { if (S._dailyLoading === key) S._dailyLoading = null; });
}
function computeLevelData() {
  if (!S.candles.length) return null;
  var c = last(S.candles), price = c.c, cur = (S.meta && S.meta.currency) || '';
  var daily = getDailyContext();
  var prevDay = daily ? previousDayFromDaily(daily, S.mode, S.symbol, S.tf) : (S.candles.length > 1 ? S.candles[S.candles.length - 2] : null);
  var classic = pivots(prevDay), cam = camarillaPivots(prevDay), fib = fibPivots(prevDay), cpr = cprPivots(prevDay);
  var prevWeek = daily ? previousPeriodFromDaily(daily, 'week') : null;
  var prevMonth = daily ? previousPeriodFromDaily(daily, 'month') : null;
  var step = roundStep(price, S.symbol, S.mode);
  var rounds = roundNumberLevels(price, step);
  var sw = swingLevels(S.candles, price);
  var atr = last(S.ind.atr);
  var atrPct = atr && price ? atr / price : 0;
  var tolPct = clamp(atrPct * 0.2, 0.0012, 0.003);
  var src = [];
  function addSrc(v, label) { if (v != null && isFinite(v) && v > 0) src.push({ price: v, label: label }); }
  if (classic) ['R3', 'R2', 'R1', 'P', 'S1', 'S2', 'S3'].forEach(function (k) { addSrc(classic[k], k === 'P' ? 'Pivot P' : 'Pivot ' + k); });
  if (cpr) { addSrc(cpr.TC, 'CPR TC'); addSrc(cpr.BC, 'CPR BC'); }
  if (prevDay) { addSrc(prevDay.h, 'PDH'); addSrc(prevDay.l, 'PDL'); addSrc(prevDay.c, 'PDC'); }
  if (prevWeek) { addSrc(prevWeek.h, 'PWH'); addSrc(prevWeek.l, 'PWL'); addSrc(prevWeek.c, 'PWC'); }
  if (prevMonth) { addSrc(prevMonth.h, 'PMH'); addSrc(prevMonth.l, 'PML'); addSrc(prevMonth.c, 'PMC'); }
  rounds.above.concat(rounds.below).forEach(function (v) { addSrc(v, 'Round ' + v.toLocaleString('en-IN')); });
  sw.above.concat(sw.below).forEach(function (l) { if (l.touches >= 2) addSrc(l.price, 'Swing level'); });
  var confluence = buildConfluence(price, src, tolPct);
  var aboveSrc = src.filter(function (s) { return s.price > price; }).sort(function (a, b) { return a.price - b.price; });
  var belowSrc = src.filter(function (s) { return s.price < price; }).sort(function (a, b) { return b.price - a.price; });
  return {
    key: levelKey(), price: price, cur: cur, hasDaily: !!daily,
    prevDay: prevDay, prevWeek: prevWeek, prevMonth: prevMonth,
    classic: classic, camarilla: cam, fib: fib, cpr: cpr,
    swings: sw, rounds: rounds, step: step, atr: atr, tolPct: tolPct,
    sources: src, confluence: confluence,
    nearestAbove: aboveSrc.length ? aboveSrc[0] : null,
    nearestBelow: belowSrc.length ? belowSrc[0] : null
  };
}
function fmtDistParts(level, price) {
  var diff = level - price, pct = price ? diff / price * 100 : 0, abs = Math.abs(diff);
  var pts = abs < 1e-9 ? '0.00' : abs >= 100 ? abs.toFixed(0) : abs >= 1 ? abs.toFixed(2) : abs.toFixed(4);
  return { diff: diff, pct: pct, cls: diff >= 0 ? 'up' : 'dn', pts: pts, side: diff >= 0 ? 'above' : 'below' };
}
function lvBell(lvPrice, side) {
  return '<button type="button" class="lvbell" data-alert="' + lvPrice + '" data-side="' + side + '" title="Set price alert at this level" aria-label="Set alert at ' + fmtPrice(lvPrice) + '">🔔</button>';
}
function fmtLevelRow(label, lvPrice, price, opts) {
  opts = opts || {};
  var cur = (S.meta && S.meta.currency) || '';
  var d = fmtDistParts(lvPrice, price);
  var bell = opts.noBell ? '' : lvBell(lvPrice, d.side);
  var head = '<span class="lvtop"><b>' + esc(label) + '</b>' + bell + '</span>';
  var body = '<span class="lvbot">' + (opts.noPrice ? '' : '<span class="lvprice">' + fmtPriceInr(lvPrice, cur) + '</span>') +
    '<small class="' + d.cls + '">' + (d.diff >= 0 ? '+' : '−') + d.pts + ' pts · ' + (d.pct >= 0 ? '+' : '') + d.pct.toFixed(2) + '%</small></span>';
  return '<div class="kv lvrow">' + head + body + '</div>';
}
function lvRangeBar(price, lo, hi) {
  if (!(hi > lo)) return '';
  var pos = clamp((price - lo) / (hi - lo) * 100, 0, 100);
  var lab = price > hi ? 'Above prev-day high' : price < lo ? 'Below prev-day low' : pos.toFixed(0) + '% of prev-day range';
  return '<div class="lvrange-wrap"><div class="lvrange"><div class="lvrange-track"></div><div class="lvrange-fill" style="width:' + pos.toFixed(1) + '%"></div><div class="lvrange-dot" style="left:' + pos.toFixed(1) + '%"></div></div>' +
    '<div class="lvrange-labels"><span>PDL ' + fmtPrice(lo) + '</span><span class="muted">' + lab + '</span><span>PDH ' + fmtPrice(hi) + '</span></div></div>';
}
function keyLevelLines(d) {
  var out = [];
  function add(v, label, color) { if (v != null && isFinite(v) && v > 0) out.push({ price: v, label: label, color: color }); }
  if (d.prevDay) { add(d.prevDay.h, 'PDH', '#fb7185'); add(d.prevDay.l, 'PDL', '#16c784'); add(d.prevDay.c, 'PDC', '#94a3b8'); }
  if (d.cpr) { add(d.cpr.TC, 'CPR-TC', '#a78bfa'); add(d.cpr.BC, 'CPR-BC', '#a78bfa'); add(d.cpr.P, 'Pivot', '#facc15'); }
  if (d.classic) { add(d.classic.R1, 'R1', '#fb7185'); add(d.classic.S1, 'S1', '#16c784'); }
  var seen = [];
  return out.filter(function (l) {
    if (seen.some(function (p) { return Math.abs(p - l.price) / l.price < 0.0005; })) return false;
    seen.push(l.price); return true;
  });
}
function renderLevels() {
  var d = S.levelData = computeLevelData();
  if (!d) {
    ['pivotBox', 'cprBox', 'swingBox', 'periodBox', 'roundBox', 'atrBox', 'confluenceBox', 'lvSummary'].forEach(function (id) { var el = $(id); if (el) el.innerHTML = ''; });
    return;
  }
  var pane = $('pane-levels');
  if (pane && pane.hidden) return; // data computed for chart; skip DOM rebuild while tab closed
  var price = d.price, cur = d.cur;
  var method = S.pivotMethod || 'classic';
  $$('#pivotSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-pm') === method); });
  var basis = d.hasDaily ? 'previous day' : 'previous candle';
  var methodName = method === 'camarilla' ? 'Camarilla' : method === 'fib' ? 'Fibonacci' : 'Classic floor';
  if ($('pivotTitle')) $('pivotTitle').textContent = methodName + ' pivots (' + basis + ')';
  var table = method === 'camarilla' ? d.camarilla : method === 'fib' ? d.fib : d.classic;
  var keys = method === 'camarilla' ? ['R4', 'R3', 'R2', 'R1', 'S1', 'S2', 'S3', 'S4'] : ['R3', 'R2', 'R1', 'P', 'S1', 'S2', 'S3'];
  $('pivotBox').innerHTML = table ? keys.map(function (k) { return fmtLevelRow(k === 'P' ? 'Pivot (P)' : k, table[k], price); }).join('') : '<span class="muted">Not enough candles for pivots.</span>';

  if (d.cpr) {
    var cpr = d.cpr;
    var bias = price > cpr.TC ? { cls: 'up', txt: 'Above CPR — bullish bias' } : price < cpr.BC ? { cls: 'dn', txt: 'Below CPR — bearish bias' } : { cls: '', txt: 'Inside CPR — neutral / range' };
    $('cprBox').innerHTML =
      fmtLevelRow('TC · top central', cpr.TC, price) +
      fmtLevelRow('Pivot (P)', cpr.P, price) +
      fmtLevelRow('BC · bottom central', cpr.BC, price) +
      '<div class="kv"><span>CPR width</span><b>' + cpr.width.toFixed(2) + ' pts <small class="muted">(' + cpr.widthPct.toFixed(2) + '%)</small></b></div>' +
      '<div class="lvnote ' + bias.cls + '"><b>' + bias.txt + '</b><br><small class="muted">' + esc(cpr.cls) + '</small></div>';
  } else { $('cprBox').innerHTML = '<span class="muted">—</span>'; }

  var sw = d.swings;
  function swingRow(l) {
    var dd = fmtDistParts(l.price, price);
    return '<div class="kv lvrow lvinline"><span class="lvname"><span class="lvprice">' + fmtPriceInr(l.price, cur) + '</span> <small class="muted">×' + l.touches + '</small></span><span class="lvright"><small class="' + dd.cls + '">' + (dd.pct >= 0 ? '+' : '') + dd.pct.toFixed(2) + '%</small>' + lvBell(l.price, dd.side) + '</span></div>';
  }
  $('swingBox').innerHTML =
    '<div class="lvsub">Resistance above</div>' + (sw.above.map(swingRow).join('') || '<div class="muted small">—</div>') +
    '<div class="lvsub">Support below</div>' + (sw.below.map(swingRow).join('') || '<div class="muted small">—</div>');

  function periodGroup(title, c, code) {
    if (!c) return '';
    return '<div class="lvsub">' + title + '</div>' +
      fmtLevelRow(code + 'H · high', c.h, price) +
      fmtLevelRow(code + 'L · low', c.l, price) +
      fmtLevelRow(code + 'C · close', c.c, price);
  }
  $('periodBox').innerHTML = d.hasDaily
    ? ((periodGroup('Previous day', d.prevDay, 'PD') + periodGroup('Previous week', d.prevWeek, 'PW') + periodGroup('Previous month', d.prevMonth, 'PM')) || '<span class="muted">—</span>')
    : '<span class="muted small">Loading higher-timeframe daily levels…</span>';

  var rb = [];
  for (var ri = d.rounds.above.length - 1; ri >= 0; ri--) rb.push(fmtLevelRow('Round ' + d.rounds.above[ri].toLocaleString('en-IN'), d.rounds.above[ri], price, { noPrice: true }));
  rb.push('<div class="lvsub">Current price ' + fmtPriceInr(price, cur) + '</div>');
  d.rounds.below.forEach(function (v) { rb.push(fmtLevelRow('Round ' + v.toLocaleString('en-IN'), v, price, { noPrice: true })); });
  $('roundBox').innerHTML = rb.join('') + '<div class="muted small" style="margin-top:6px">Step ' + d.step.toLocaleString('en-IN') + (S.symbol === '^NSEI' ? ' pts — Nifty 50 psychological levels' : '') + '</div>';

  if (d.atr) {
    var atr = d.atr;
    var plan = S.tradePlan || buildTradePlan(S.candles, S.ind, S.scores, S.chances, S.ai);
    var pl = plan && plan.main ? plan.main : null;
    var dirn = pl ? pl.dir : (S.scores && S.scores.overall >= 0 ? 1 : -1);
    var trigger = pl ? pl.trigger : price;
    var stop = pl ? pl.stop : price - dirn * 2 * atr;
    var t1 = pl ? pl.target1 : price + dirn * 3 * atr;
    var t2 = pl ? pl.target2 : price + dirn * 4.5 * atr;
    var cond = plan && plan.dir === 0 ? ' breakout, waiting for direction' : '';
    $('atrBox').innerHTML =
      '<div class="kv"><span>ATR</span><b>' + fmtPriceInr(atr, cur) + '</b></div>' +
      '<div class="kv"><span>Entry trigger — close ' + (dirn > 0 ? 'above' : 'below') + ' (' + (dirn > 0 ? 'long' : 'short') + cond + ')</span><b>' + fmtPriceInr(trigger, cur) + '</b></div>' +
      '<div class="kv"><span>Suggested stop (2×ATR)</span><b class="dn">' + fmtPriceInr(stop, cur) + '</b></div>' +
      '<div class="kv"><span>Target 1 (1.5R)</span><b class="up">' + fmtPriceInr(t1, cur) + '</b></div>' +
      '<div class="kv"><span>Target 2 (2R)</span><b class="up">' + fmtPriceInr(t2, cur) + '</b></div>' +
      '<div class="kv"><span>Chance target before stop (past brackets, unconditional)</span><b>' + (pl && pl.chance != null ? pl.chance + '%' : '—') + '</b></div>' +
      '<p class="muted small">Aligned with Suggestions, Simple view and Entry &amp; Exit. Auto-filled into the Risk Calculator. Check nearby swing levels before placing stops exactly on round ATR distances.</p>';
    // Auto-fill risk inputs from the plan only while the user hasn't edited
    // them on this symbol; manual values must survive live ticks / polls.
    var rkCurEl = $('rkCur');
    if (rkCurEl && !S._rkCurManual) {
      var symCur = (S.meta && S.meta.currency) || '';
      var optVals = Array.prototype.map.call(rkCurEl.options || [], function (o) { return o.value; });
      if (symCur && optVals.indexOf(symCur) >= 0) rkCurEl.value = symCur;
    }
    if (!S._riskManual) {
      $('rkEntry').value = trigger.toFixed(trigger >= 1 ? 2 : 6);
      $('rkStop').value = stop.toFixed(stop >= 1 ? 2 : 6);
      $('rkDir').value = dirn > 0 ? 'long' : 'short';
    }
    calcRisk();
  } else { $('atrBox').innerHTML = '<span class="muted">Not enough candles for ATR plan.</span>'; }

  var conf = d.confluence || [];
  var confAbove = conf.filter(function (z) { return z.price > price; }).sort(function (a, b) { return a.price - b.price; }).slice(0, 3);
  var confBelow = conf.filter(function (z) { return z.price < price; }).sort(function (a, b) { return b.price - a.price; }).slice(0, 3);
  function confCard(z) {
    var dd = fmtDistParts(z.price, price);
    var tags = z.labels.map(function (l) { return '<span class="confl-tag">' + esc(l) + '</span>'; }).join('');
    return '<div class="confl"><div class="confl-top"><b>' + fmtPriceInr(z.price, cur) + '</b><span class="confl-count">' + z.count + ' confluences</span></div>' +
      '<div class="confl-tags">' + tags + '</div>' +
      '<div class="confl-bot"><small class="' + dd.cls + '">' + (dd.diff >= 0 ? '+' : '−') + dd.pts + ' pts · ' + (dd.pct >= 0 ? '+' : '') + dd.pct.toFixed(2) + '%</small><button type="button" class="lvbell" data-alert="' + z.price + '" data-side="' + dd.side + '" title="Set price alert at this zone" aria-label="Set alert at ' + fmtPrice(z.price) + '">🔔</button></div></div>';
  }
  var confHtml = '';
  if (confAbove.length) confHtml += '<div class="confl-group"><div class="lvsub">Resistance zones above</div><div class="conflgrid">' + confAbove.map(confCard).join('') + '</div></div>';
  if (confBelow.length) confHtml += '<div class="confl-group"><div class="lvsub">Support zones below</div><div class="conflgrid">' + confBelow.map(confCard).join('') + '</div></div>';
  $('confluenceBox').innerHTML = confHtml || '<span class="muted small">No multi-factor confluence near price right now — levels are spread out.</span>';

  var sumEl = $('lvSummary');
  if (sumEl) {
    var nifty = isNifty50();
    var na = d.nearestAbove, nb = d.nearestBelow;
    var biasTxt = d.cpr ? (price > d.cpr.TC ? 'Above CPR' : price < d.cpr.BC ? 'Below CPR' : 'Inside CPR') : '—';
    var biasCls = d.cpr ? (price > d.cpr.TC ? 'up' : price < d.cpr.BC ? 'dn' : '') : '';
    function sumItem(lab, val, sub, cls) {
      return '<div class="lvsum-item"><small>' + lab + '</small><b class="' + (cls || '') + '">' + val + '</b>' + (sub ? '<small class="muted">' + sub + '</small>' : '') + '</div>';
    }
    sumEl.innerHTML =
      '<div class="lvsum-head"><span class="lvpill">' + (nifty ? 'NIFTY 50' : esc(S.symbol.replace(/USDT$/, ''))) + '</span> <b>' + (nifty ? 'Key levels dashboard' : 'Key levels') + '</b>' +
      (d.hasDaily && d.prevDay ? '<span class="muted small">· previous session ' + fmtTime(d.prevDay.t, '1d') + '</span>' : '') + '</div>' +
      '<div class="lvsum-grid">' +
      sumItem('CPR bias', biasTxt, d.cpr ? ('width ' + d.cpr.widthPct.toFixed(2) + '% · ' + (d.cpr.widthPct <= 0.2 ? 'narrow' : d.cpr.widthPct <= 0.45 ? 'medium' : 'wide')) : '', biasCls) +
      sumItem('Nearest resistance', na ? fmtPriceInr(na.price, cur) : '—', na ? esc(na.label) + ' · +' + ((na.price - price) / price * 100).toFixed(2) + '%' : '', '') +
      sumItem('Nearest support', nb ? fmtPriceInr(nb.price, cur) : '—', nb ? esc(nb.label) + ' · ' + ((nb.price - price) / price * 100).toFixed(2) + '%' : '', '') +
      sumItem('CPR range', d.cpr ? fmtPrice(d.cpr.BC) + ' – ' + fmtPrice(d.cpr.TC) : '—', d.cpr ? 'Pivot ' + fmtPrice(d.cpr.P) : '', '') +
      '</div>' +
      (d.prevDay ? lvRangeBar(price, d.prevDay.l, d.prevDay.h) : '');
  }
}
function calcRisk() {
  var acc = parseFloat($('rkAcc').value) || 0, riskPct = parseFloat($('rkRisk').value) || 0;
  var entry = parseFloat($('rkEntry').value), stop = parseFloat($('rkStop').value);
  var cur = $('rkCur').value, pcur = (S.meta && S.meta.currency) || cur, dirn = $('rkDir').value === 'long' ? 1 : -1;
  var out = $('rkOut'); if (!out) return;
  if (!entry || !stop || entry === stop) { out.innerHTML = '<span class="muted">Enter entry &amp; stop prices to size the position.</span>'; return; }
  var dist = Math.abs(entry - stop), riskAmt = acc * riskPct / 100;
  var qty = dist > 0 ? riskAmt / dist : 0, posVal = qty * entry;
  function cell(lab, val, cls) { return '<div class="btstat"><small>' + lab + '</small><b class="' + (cls || '') + '">' + val + '</b></div>'; }
  out.innerHTML =
    cell('Risk amount', cur + fmtNum(riskAmt)) +
    cell('Quantity', qty >= 1 ? qty.toFixed(2) : qty.toFixed(6)) +
    cell('Position value', cur + fmtNum(posVal)) +
    cell('Risk distance', fmtPriceInr(dist, pcur)) +
    cell('Target 1.5R', fmtPriceInr(entry + dirn * 1.5 * dist, pcur), 'up') +
    cell('Target 2R', fmtPriceInr(entry + dirn * 2 * dist, pcur), 'up') +
    cell('Target 3R', fmtPriceInr(entry + dirn * 3 * dist, pcur), 'up') +
    cell('Reward : Risk', '1 : 3 max');
}
function renderBacktest() {
  var strat = $('btStrategy').value;
  var res = runBacktest(S.candles, S.ind, strat);
  var names = { ma: 'MA Crossover 20/50', rsi: 'RSI Mean-Reversion', macd: 'MACD Cross', bb: 'Bollinger Bounce' };
  function cell(lab, val, cls) { return '<div class="btstat"><small>' + lab + '</small><b class="' + (cls || '') + '">' + val + '</b></div>'; }
  $('btStats').innerHTML =
    cell(names[strat] + ' return', fmtPct(res.retPct, true), res.retPct >= 0 ? 'up' : 'dn') +
    cell('Buy & hold', fmtPct(res.bhPct, true), res.bhPct >= 0 ? 'up' : 'dn') +
    cell('Trades', String(res.trades.length) + (res.open ? ' (+open)' : '')) +
    cell('Win rate', res.winRate.toFixed(0) + '%') +
    cell('Profit factor', isFinite(res.profitFactor) ? res.profitFactor.toFixed(2) : '∞') +
    cell('Max drawdown', res.maxDD.toFixed(1) + '%', 'dn');
  var bhEq = S.ind.closes.map(function (v) { return v / S.ind.closes[0] * 100; });
  drawMultiLine($('btChart'), [{ data: res.equity, color: '#22d3ee' }, { data: bhEq, color: '#69748f' }], { fmt: function (v) { return v.toFixed(1); } });
  $('btTrades').innerHTML = '<span style="color:#22d3ee">— Strategy equity (start 100)</span> &nbsp; <span style="color:#69748f">— Buy &amp; hold</span>' +
    (res.trades.length ? '<br>Last ' + Math.min(6, res.trades.length) + ' trades: ' + res.trades.slice(-6).map(function (t) { return '<span class="' + (t.win ? 'up' : 'dn') + '">' + fmtPct(t.pnlPct, true) + '</span>'; }).join(' · ') : '<br>No completed trades in this window — try a longer timeframe (1D/1W).');
}
function renderNews(items) {
  var pos = 0, neg = 0, neu = 0;
  // sentiment cached for the Suggestions panel (set after counting below)
  items.forEach(function (it) { if (it.sent > 0) pos++; else if (it.sent < 0) neg++; else neu++; });
  var sentScore = (pos + neg) ? Math.round((pos - neg) / (pos + neg) * 100) / 100 : 0;
  S.newsSentiment = { pos: pos, neg: neg, neu: neu, score: sentScore,
    label: sentScore >= 0.25 ? 'positive' : sentScore <= -0.25 ? 'negative' : 'mixed',
    bucket: sentScore >= 0.25 ? 'sent-pos' : sentScore <= -0.25 ? 'sent-neg' : 'sent-mixed' };
  var total = Math.max(1, pos + neg + neu);
  var mood = pos > neg ? 'Headlines skew positive' : neg > pos ? 'Headlines skew negative' : 'Headlines are mixed/neutral';
  $('newsSent').innerHTML = '<b>' + mood + '</b> <span class="muted small">(keyword count: ' + pos + ' positive · ' + neg + ' negative · ' + neu + ' neutral)</span>' +
    '<div class="sentbar"><span class="p" style="width:' + (pos / total * 100) + '%"></span><span class="u" style="width:' + (neu / total * 100) + '%"></span><span class="n" style="width:' + (neg / total * 100) + '%"></span></div>';
  $('newsList').innerHTML = items.map(function (it) {
    var when = it.date ? new Date(it.date).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST' : '';
    var sentLab = it.sent > 0 ? '<span class="up">▲ +</span>' : it.sent < 0 ? '<span class="dn">▼ −</span>' : '<span class="muted">●</span>';
    return '<a class="newsitem" href="' + esc(/^https?:\/\//i.test(it.link || '') ? it.link : '#') + '" target="_blank" rel="noopener noreferrer">' + esc(it.title) + ' ' + sentLab + '<small>' + esc(it.source) + (when ? ' · ' + when : '') + '</small></a>';
  }).join('');
  S.newsListHtml = $('newsList').innerHTML;
  if (S.simpleView) renderSimpleView();
  renderInvestorChecklist();
}
function renderChances() {
  var ch = S.chances;
  if (!ch) {
    $('probMain').innerHTML = '<span class="muted">Not enough history on this timeframe to estimate chances — try 1D or 1W, or a more liquid symbol.</span>';
    $('probEvidence').innerHTML = '';
    $('adviceBox').innerHTML = '<span class="muted">Suggestions need a valid loaded symbol.</span>';
    return;
  }
  var h1 = ch.horizons[1], p = h1.p;
  var expTxt = h1.empP == null ? '—' : (h1.exp >= 0 ? '+' : '') + h1.exp.toFixed(2) + '%';
  var aiLine = '';
  if (ch.ai) {
    var e1 = ch.ai.expPct1 != null ? '±' + Math.abs(ch.ai.expPct1).toFixed(2) + '%' : '—';
    var e5 = ch.ai.expPct5 != null ? '±' + Math.abs(ch.ai.expPct5).toFixed(2) + '%' : '—';
    var drvList = aiDriverList(ch.ai.drivers, 4);
    var drv = drvList.length ? '<br>Main clues: ' + drvList.map(function (d) { return esc(d.label) + ' (' + (d.contrib > 0 ? 'favours UP' : 'favours DOWN') + ')'; }).join(' · ') : '';
    var sk = ch.ai.skill != null ? ' Brier skill <b>' + (ch.ai.skill >= 0 ? '+' : '') + (ch.ai.skill * 100).toFixed(2) + '%</b>.' : '';
    var v5t = ch.ai.valAcc5 != null ? ' 5-bar: <b>' + ch.ai.valAcc5 + '%</b> vs ' + ch.ai.baseAcc5 + '% (' + ch.ai.nVal5 + ').' : '';
    var edgeTxt = ch.ai.proven ? '' : ' <b>No proven edge</b> — probabilities shrunk toward the historical base rate (treat any lean as weak, not proven).';
    aiLine = '<div class="muted small" style="margin-top:8px">🤖 <b>AI model</b> (trained on ' + ch.ai.samples + ' past candles, walk-forward on ' + ch.ai.nVal + ' unseen candles in ' + ch.ai.folds + ' folds: <b>' + ch.ai.valAcc + '%</b> vs ' + ch.ai.baseAcc + '% baseline.' + sk + v5t + ')' + edgeTxt + ' Typical move <b>' + e1 + '</b> next candle, <b>' + e5 + '</b> over 5 (ATR-based range).' + drv + '</div>';
  }
  var memNow = activeAiMemory();
  var memLine = '';
  if (memNow || (S._aiMemoryState && S._aiMemoryState.configured === false)) {
    var memTxt = aiMemoryPlainText(memNow);
    if (memNow && memNow.lessons && memNow.lessons.length > 1) memTxt += ' ' + memNow.lessons[1];
    var appliedTxt = ch.memory && ch.memory.applied ? ' <b>Applied to next-candle odds: ' + (ch.memory.adjPp >= 0 ? '+' : '') + ch.memory.adjPp + ' pp calibration trim.</b>' : '';
    memLine = '<div class="muted small" style="margin-top:8px">🧠 <b>Server memory</b> · ' + esc(memTxt) + appliedTxt + '</div>';
  }
  var plan = S.tradePlan || buildTradePlan(S.candles, S.ind, S.scores, ch, S.ai);
  var planHtml = '';
  if (plan && plan.main) {
    var curP = (S.meta && S.meta.currency) || '', pm = plan.main;
    if (plan.dir !== 0) {
      planHtml = '<div class="muted small" style="margin-top:8px">🎯 <b>Trade plan (' + (plan.dir > 0 ? 'LONG' : 'SHORT') + '):</b> entry trigger <b>close ' + (pm.dir > 0 ? 'above' : 'below') + ' ' + fmtPriceInr(pm.trigger, curP) + '</b> · stop-loss <b>' + fmtPriceInr(pm.stop, curP) + '</b> · target <b>' + fmtPriceInr(pm.target1, curP) + '</b>' + (pm.chance != null ? ' · target hit before stop in <b>' + pm.chance + '%</b> of past brackets (unconditional, not setup-matched)' : '') + '</div>';
    } else {
      planHtml = '<div class="muted small" style="margin-top:8px">🎯 <b>Trade plans (waiting for direction):</b> Long: close above <b>' + fmtPriceInr(plan.bull.trigger, curP) + '</b> · stop <b>' + fmtPriceInr(plan.bull.stop, curP) + '</b> · target <b>' + fmtPriceInr(plan.bull.target1, curP) + '</b>' + (plan.bull.chance != null ? ' (' + plan.bull.chance + '% hit rate)' : '') + ' — Short: close below <b>' + fmtPriceInr(plan.bear.trigger, curP) + '</b> · stop <b>' + fmtPriceInr(plan.bear.stop, curP) + '</b> · target <b>' + fmtPriceInr(plan.bear.target1, curP) + '</b>' + (plan.bear.chance != null ? ' (' + plan.bear.chance + '% hit rate)' : '') + '</div>';
    }
  }
  $('probMain').innerHTML =
    '<div class="probtop"><span class="up">▲ UP <b>' + p + '%</b></span><span class="dn">▼ DOWN <b>' + (100 - p) + '%</b></span></div>' +
    '<div class="probbar"><span class="pu" style="width:' + p + '%"></span><span class="pd"></span></div>' +
    '<div class="muted small">Chance the <b>next ' + S.tf.toUpperCase() + ' candle</b> closes higher, from ' + ch.base.cnt + ' similar historical candles + current score. Expected next-candle move in similar setups: <b>' + expTxt + '</b>. Confidence: <b>' + esc(ch.confidence) + '</b>. Base rate (all candles): ' + ch.base.upPct.toFixed(0) + '% up.</div>' +
    '<div class="probhz">' +
    '<div class="hz"><small>Next 5 candles up</small><b class="' + (ch.horizons[5].p >= 50 ? 'up' : 'dn') + '">' + ch.horizons[5].p + '%</b><em class="muted">exp ' + (ch.horizons[5].exp >= 0 ? '+' : '') + ch.horizons[5].exp.toFixed(1) + '%</em></div>' +
    '<div class="hz"><small>Next 20 candles up</small><b class="' + (ch.horizons[20].p >= 50 ? 'up' : 'dn') + '">' + ch.horizons[20].p + '%</b><em class="muted">exp ' + (ch.horizons[20].exp >= 0 ? '+' : '') + ch.horizons[20].exp.toFixed(1) + '%</em></div>' +
    '<div class="hz"><small>Score-implied</small><b>' + h1.scoreP + '%</b><em class="muted">from signal score</em></div>' +
    (ch.ai ? '<div class="hz"><small>🤖 AI model</small><b class="' + (ch.ai.p1 >= 53 ? 'up' : ch.ai.p1 <= 47 ? 'dn' : '') + '">' + ch.ai.p1 + '% up</b><em class="muted">next 5: ' + ch.ai.p5 + '% up</em></div>' : '') +
    '</div>' + aiLine + memLine + planHtml;
  $('probEvidence').innerHTML = '<h3>Evidence — how similar setups did</h3>' + ch.evidence.map(function (e) {
    if (e.h1.upPct == null) return '';
    var up = e.h1.upPct >= 50;
    return '<div class="evrow"><span class="evlab"><b>' + esc(e.label) + '</b><small>' + esc(e.detail) + ' · avg next move ' + (e.h1.avgRet >= 0 ? '+' : '') + e.h1.avgRet.toFixed(2) + '%</small></span><span class="evpct ' + (up ? 'up' : 'dn') + '">▲ ' + e.h1.upPct.toFixed(0) + '%</span><span class="evn">n=' + e.h1.cnt + '</span></div>';
  }).join('') + '<p class="muted small">▲ % = share of times the next candle closed higher after setups like the current one. Small samples (low n) are less reliable.</p>';
  var sugg = S.suggestions || [];
  $('adviceBox').innerHTML = sugg.length ? sugg.map(function (s) {
    var lv = s.levels ? '<div>' + Object.keys(s.levels).map(function (k) { return '<div class="lv"><span>' + esc(k) + '</span><b>' + esc(s.levels[k]) + '</b></div>'; }).join('') + '</div>' : '';
    return '<div class="sugg ' + s.type + '"><span>' + s.icon + '</span><span><b>' + esc(s.title) + '</b>' + esc(s.detail) + lv + '</span></div>';
  }).join('') + '<p class="muted small">Suggestions are rule-based education, not financial advice. Always confirm on your broker/exchange and manage risk.</p>' : '<span class="muted">No strong suggestion right now — neutral conditions.</span>';
}
/* ---------- stock AI pre-investment checklist ---------- */
var INVESTOR_MANUAL_CHECKS = [
  { id: 'business', label: 'Business model & moat', detail: 'What does the company sell, who pays for it, and why won’t a competitor copy it? Read the latest annual report and investor presentation.' },
  { id: 'financials', label: 'Financial statements', detail: 'Check 3–5 years of revenue/profit growth, operating margin, cash flow from operations, debt/equity, interest coverage and receivables. Profits without cash flow are a red flag.' },
  { id: 'valuation', label: 'Valuation vs peers', detail: 'Compare P/E, P/B, EV/EBITDA and dividend yield with 3–5 listed peers and the company’s own 5-year average. A great company can still be a bad price.' },
  { id: 'governance', label: 'Governance & ownership', detail: 'Promoter/insider holding and pledged shares, related-party transactions, auditor qualifications or changes, board independence and any regulatory actions.' },
  { id: 'events', label: 'Events & exchange filings', detail: 'Check the next results date, dividends/splits/bonus, guidance, order wins, litigation and any corporate announcements on NSE/BSE or SEC filings.' },
  { id: 'liquidity', label: 'Liquidity & tradability', detail: 'Average daily volume, delivery percentage, bid–ask spread, circuit limits and the F&O ban list (if any). Thin stocks can trap you at exit.' },
  { id: 'costs', label: 'Costs, taxes & holding period', detail: 'Brokerage, STT, GST, stamp duty, DP charges and capital-gains tax depend on holding period and country. Confirm exact rules with your broker/CA.' },
  { id: 'size', label: 'Position size, diversification & horizon', detail: 'Risk only 1–2% of capital per trade, avoid one-sector concentration, use money you won’t need for 5+ years, and keep an emergency fund separate.' },
  { id: 'legit', label: 'Advice legitimacy', detail: 'Verify any adviser is registered with SEBI (or the local regulator), ignore “guaranteed returns” and tips, and cross-check news with official exchange filings.' }
];
function investorChecklist(st) {
  st = st || S;
  var candles = st.candles || [], ind = st.ind || {}, meta = st.meta || {}, scores = st.scores || null, ai = st.ai || null, plan = st.tradePlan || null;
  var symbol = st.symbol || '', tf = st.tf || '1d';
  var tickedMap = (st.checklist && typeof st.checklist === 'object' ? st.checklist : {})[symbol] || {};
  var manual = INVESTOR_MANUAL_CHECKS.map(function (m) {
    return { id: m.id, label: m.label, detail: m.detail, checked: !!tickedMap[m.id] };
  });
  var auto = [];
  function add(id, label, status, detail) { auto.push({ id: id, label: label, status: status, detail: detail }); }
  if (!candles.length) return { auto: auto, manual: manual, summary: null, empty: true };
  var lastC = last(candles) || {};
  var price = (meta.price != null && isFinite(meta.price) && meta.price > 0) ? meta.price : lastC.c;
  var cur = meta.currency || '';
  var s20 = ind.sma20 ? last(ind.sma20) : null, s50 = ind.sma50 ? last(ind.sma50) : null, s200 = ind.sma200 ? last(ind.sma200) : null;
  var adx = ind.adx ? last(ind.adx) : null;
  if (!(price > 0) || s20 == null || s50 == null) {
    add('trend', 'Trend alignment', 'na', 'Not enough candles for moving averages on this timeframe — switch to 1D or 1W for a meaningful trend check.');
  } else {
    var aboveShort = price > s20 && price > s50, longOk = s200 == null ? true : price > s200;
    var adxTxt = adx != null ? ' ADX ' + adx.toFixed(0) + (adx >= 25 ? ' (strong trend)' : adx >= 20 ? ' (developing trend)' : ' (weak/choppy trend)') + '.' : '';
    if (aboveShort && longOk) add('trend', 'Trend alignment', 'pass', 'Price is above SMA20 (' + fmtPriceTxt(s20, cur) + '), SMA50 (' + fmtPriceTxt(s50, cur) + ')' + (s200 != null ? ' and SMA200 (' + fmtPriceTxt(s200, cur) + ')' : '') + '.' + adxTxt);
    else if (!aboveShort && longOk) add('trend', 'Trend alignment', 'warn', 'Long-term trend is intact (above SMA200) but price is below SMA20/SMA50 — short-term pullback; wait for a reclaim or a confirmed reversal.' + adxTxt);
    else if (aboveShort && !longOk) add('trend', 'Trend alignment', 'warn', 'Short-term bounce above SMA20/50, but price is still below SMA200 (' + fmtPriceTxt(s200, cur) + ') — long-term trend not repaired yet.' + adxTxt);
    else add('trend', 'Trend alignment', 'warn', 'Price is below SMA20, SMA50' + (s200 != null ? ' and SMA200' : '') + ' — downtrend; buying here is catching a falling knife until the trend repairs.' + adxTxt);
  }
  var rsi = ind.rsi ? last(ind.rsi) : null, macdH = ind.macd && ind.macd.hist ? last(ind.macd.hist) : null;
  if (rsi == null) add('momentum', 'Momentum quality', 'na', 'RSI/MACD not available yet — load more candles.');
  else {
    var momNote = ' RSI ' + rsi.toFixed(0) + (macdH != null ? ', MACD histogram ' + (macdH >= 0 ? 'positive' : 'negative') : '') + '.';
    if (rsi >= 70) add('momentum', 'Momentum quality', 'warn', 'Overbought — RSI ' + rsi.toFixed(0) + ' (≥70): chasing here has poor risk/reward; wait for a dip or consolidation.' + momNote);
    else if (rsi <= 30) add('momentum', 'Momentum quality', 'warn', 'Oversold — RSI ' + rsi.toFixed(0) + ' (≤30): downside momentum is stretched; only trust a bounce after price reclaims SMA20 or a bullish pattern confirms.' + momNote);
    else if (rsi >= 45 && rsi <= 68 && (macdH == null || macdH >= 0)) add('momentum', 'Momentum quality', 'pass', 'Balanced momentum —' + momNote);
    else add('momentum', 'Momentum quality', 'warn', 'Momentum is mixed or fading —' + momNote + ' Wait for alignment before entering.');
  }
  var pm = plan && plan.main ? plan.main : null;
  if (!pm) add('plan', 'Entry, stop-loss & reward:risk', 'na', 'No trade plan yet — wait for more data or build one in the Entry & Exit tab.');
  else {
    var dirW = plan.biased ? (plan.dir > 0 ? 'long' : 'short') : 'conditional ' + (pm.dir > 0 ? 'long' : 'short');
    var rr = pm.stopDist > 0 ? (pm.tgtDist / pm.stopDist) : (pm.rr || 1.5);
    var chanceTxt = pm.chance != null ? ' Target-before-stop hit ' + pm.chance + '% of past brackets (unconditional, not setup-matched).' : '';
    var planTxt = 'Plan (' + dirW + '): trigger close ' + (pm.dir > 0 ? 'above ' : 'below ') + fmtPriceTxt(pm.trigger, cur) + ', stop-loss ' + fmtPriceTxt(pm.stop, cur) + ', target ' + fmtPriceTxt(pm.target1, cur) + ', reward:risk 1:' + Number(rr).toFixed(1) + '.' + chanceTxt;
    if (plan.biased && pm.chance != null && pm.chance >= 45) add('plan', 'Entry, stop-loss & reward:risk', 'pass', planTxt + ' Never enter without the stop and position size.');
    else if (!plan.biased) add('plan', 'Entry, stop-loss & reward:risk', 'warn', 'No confirmed direction — ' + planTxt + ' Wait for the breakout trigger (or no trade).');
    else add('plan', 'Entry, stop-loss & reward:risk', 'warn', planTxt + ' Historical hit-rate is below half — the odds are not in your favour yet.');
  }
  var atr = ind.atr ? last(ind.atr) : null;
  if (!(atr > 0) || !(price > 0)) add('volatility', 'Volatility & position sizing', 'na', 'ATR unavailable on this timeframe — check volatility yourself before sizing.');
  else {
    var atrPct = atr / price * 100;
    var vTxt = 'ATR is ' + atrPct.toFixed(2) + '% of price per ' + tf.toUpperCase() + ' candle. Keep risk ≤1% of capital per trade and use the Risk Calculator to size the position.';
    if (atrPct > 2) add('volatility', 'Volatility & position sizing', 'warn', (atrPct > 4 ? 'High volatility — ' : 'Moderate-to-high volatility — ') + vTxt);
    else add('volatility', 'Volatility & position sizing', 'pass', 'Normal volatility — ' + vTxt);
  }
  var last20 = candles.slice(-20), avgV = 0;
  last20.forEach(function (c) { avgV += (c.v || 0); });
  avgV = last20.length ? avgV / last20.length : 0;
  var lastV = lastC.v || 0;
  if (!(avgV > 0) || !(lastV > 0)) add('volume', 'Volume & liquidity confirmation', 'na', 'Volume is zero or unavailable (normal for some indices) — verify average traded volume and bid–ask spread on the exchange.');
  else {
    var vr = lastV / avgV;
    if (vr >= 1.2) add('volume', 'Volume & liquidity confirmation', 'pass', 'Latest volume is ' + vr.toFixed(1) + '× the 20-candle average — participation supports the move. Still check delivery % on the exchange.');
    else if (vr < 0.6) add('volume', 'Volume & liquidity confirmation', 'warn', 'Latest volume is only ' + vr.toFixed(1) + '× the 20-candle average — weak participation; breakouts can fail without volume.');
    else add('volume', 'Volume & liquidity confirmation', 'pass', 'Latest volume is ' + vr.toFixed(1) + '× the 20-candle average — normal participation; confirm liquidity on your exchange.');
  }
  if (meta.high52 != null && meta.low52 != null && meta.high52 > meta.low52 && isFinite(meta.high52) && isFinite(meta.low52)) {
    var pos = (price - meta.low52) / (meta.high52 - meta.low52) * 100;
    var posTxt = Math.max(0, Math.min(100, pos)).toFixed(0) + '% of the 52-week range (' + fmtPriceTxt(meta.low52, cur) + ' – ' + fmtPriceTxt(meta.high52, cur) + ').';
    if (pos >= 90) add('range', 'Price location in 52-week range', 'warn', 'Near the 52-week high — ' + posTxt + ' Chasing highs needs strong confirmation; wait for a breakout or pullback.');
    else if (pos <= 10) add('range', 'Price location in 52-week range', 'warn', 'Near the 52-week low — ' + posTxt + ' Cheap for a reason? Check fundamentals and news before averaging down.');
    else add('range', 'Price location in 52-week range', 'pass', 'Mid-range — ' + posTxt + ' Not stretched at either extreme.');
  } else add('range', 'Price location in 52-week range', 'na', '52-week high/low not available — check the yearly range on your exchange.');
  var ns = st.newsSentiment;
  if (ns && (ns.pos + ns.neg) >= 3) {
    var mood = ns.neg > ns.pos ? 'negative' : ns.pos > ns.neg ? 'positive' : 'mixed/neutral';
    var newsDetail = ns.pos + ' positive vs ' + ns.neg + ' negative recent headlines (' + mood + '). Read the actual stories and check the next results date and exchange filings before investing.';
    if (ns.neg > ns.pos + 1) add('news', 'News & event risk', 'warn', 'Headlines skew negative — ' + newsDetail);
    else add('news', 'News & event risk', ns.pos > ns.neg + 1 ? 'pass' : 'na', 'Headlines skew ' + mood + ' — ' + newsDetail);
  } else add('news', 'News & event risk', 'na', 'Not enough headlines loaded — check the next results/earnings date, dividends, splits and exchange announcements manually.');
  if (ai && ai.current) {
    var rel = aiPlainReliability(ai);
    if (rel && rel.acc != null && rel.base != null) {
      add('ai', 'AI model reliability', rel.proven ? 'pass' : 'warn',
        'Walk-forward check: right ' + rel.acc + '% vs ' + rel.base + '% baseline on ' + rel.n + ' unseen past candles (' + rel.label + '). Trained on ' + ai.samples1 + ' past candles. AI reads price/volume patterns only — never fundamentals, and its odds are not certainty.');
    } else add('ai', 'AI model reliability', 'na', 'AI model has not been validated yet on unseen candles — do not rely on its lean.');
  } else add('ai', 'AI model reliability', 'na', 'AI needs at least 90 candles on this timeframe to train and validate — not available yet.');
  var mem = st.aiMemory || (st === S ? activeAiMemory() : null);
  if (mem && mem.n >= 8) {
    add('aimemory', 'Server memory learning', mem.proven ? 'pass' : 'warn',
      'Server memory has ' + mem.n + ' resolved forecasts' + (mem.acc != null && mem.baseAcc != null ? ': ' + mem.acc + '% direction hit vs ' + mem.baseAcc + '% baseline.' : '.') + (mem.proven ? ' Meets the skill gate — still odds, not certainty.' : ' Not yet a proven edge; it only trims calibration slightly.'));
  }
  var ex = meta.exchange || '';
  var src = meta.priceSource || meta.src || '';
  if (ex || meta.name) add('listing', 'Listing & quote sanity', ex ? 'pass' : 'warn',
    'Loaded ' + (meta.name ? meta.name + ' (' : '') + symbol + (meta.name ? ')' : '') + (ex ? ' on ' + ex : '') + (cur ? ' · ' + cur : '') + (src ? ' · source: ' + src : '') + '. Confirm the ISIN / NSE-vs-BSE or ADR listing and that your broker shows the same price before ordering.');
  else add('listing', 'Listing & quote sanity', 'na', 'Exchange metadata unavailable — verify the exact listing, ISIN and currency on your broker.');
  var counts = { pass: 0, warn: 0, na: 0 };
  auto.forEach(function (c) { counts[c.status] = (counts[c.status] || 0) + 1; });
  return {
    auto: auto, manual: manual,
    summary: { pass: counts.pass, warn: counts.warn, na: counts.na, autoTotal: auto.length, manualDone: manual.filter(function (m) { return m.checked; }).length, manualTotal: manual.length }
  };
}
function resetInvestorChecklist() {
  S._ckManualKey = null;
  var auto = $('ckAuto'), manual = $('ckManual'), sum = $('ckSummary');
  if (auto) auto.innerHTML = '<span class="muted small">Loading stock data…</span>';
  if (manual) manual.innerHTML = '';
  if (sum) sum.innerHTML = '';
}
function renderInvestorChecklist(force) {
  var pane = $('pane-checklist'); if (!pane || pane.hidden) return;
  var boxAuto = $('ckAuto'), boxManual = $('ckManual'), sum = $('ckSummary');
  if (!boxAuto || !boxManual) return;
  var res = investorChecklist(S);
  if (sum) {
    if (res.summary) {
      var mm = res.summary.manualDone + '/' + res.summary.manualTotal;
      sum.innerHTML =
        '<span class="ckpill ok">✓ ' + res.summary.pass + ' data checks OK</span>' +
        '<span class="ckpill warn">! ' + res.summary.warn + ' to verify</span>' +
        (res.summary.na ? '<span class="ckpill na">– ' + res.summary.na + ' not available</span>' : '') +
        '<span class="ckpill ' + (res.summary.manualDone === res.summary.manualTotal ? 'ok' : 'warn') + '">☑ ' + mm + ' human checks ticked</span>';
    } else sum.innerHTML = '';
  }
  function ico(st) { return st === 'pass' ? '✓' : st === 'warn' ? '!' : '–'; }
  function stat(st) { return st === 'pass' ? 'Looks OK' : st === 'warn' ? 'Check' : 'Not available'; }
  boxAuto.innerHTML = res.auto.length ? res.auto.map(function (c) {
    return '<div class="ckitem ck-' + c.status + '"><span class="ckico">' + ico(c.status) + '</span><div><b>' + esc(c.label) + '<span class="ckstat">' + stat(c.status) + '</span></b><p>' + esc(c.detail) + '</p></div></div>';
  }).join('') : '<span class="muted small">Waiting for stock data — load a symbol such as RELIANCE.NS, TCS.NS, ^NSEI or AAPL.</span>';
  var mKey = S.mode + '|' + S.symbol;
  if (force || S._ckManualKey !== mKey || !boxManual.children.length) {
    boxManual.innerHTML = res.manual.map(function (m) {
      return '<label class="ckitem ckmanual ' + (m.checked ? 'done' : '') + '"><input type="checkbox" data-ck="' + esc(m.id) + '"' + (m.checked ? ' checked' : '') + '><div><b>' + esc(m.label) + '</b><p>' + esc(m.detail) + '</p></div></label>';
    }).join('');
    S._ckManualKey = mKey;
  }
}
/* ---------- entry & exit plan ---------- */
function tfUnit() {
  return ({ '1m': 'minute', '5m': '5-min candle', '15m': '15-min candle', '1h': 'hour', '4h': '4-hour candle', '1d': 'trading day', '1w': 'week', '1M': 'month' })[S.tf] || 'candle';
}
function rangeBar(cur, st) {
  if (!st) return '';
  var lo = st.p10, hi = st.p90, span = (hi - lo) || 0.0001;
  function pos(r) { return clamp((r - lo) / span * 100, 0, 100); }
  function px(r) { return fmtPriceInr(cur * (1 + r), (S.meta && S.meta.currency) || ''); }
  return '<div class="rangebar">' +
    '<span class="lbl" style="left:0">' + px(lo) + '</span>' +
    '<span class="lbl m" style="left:' + pos(st.med) + '%">' + px(st.med) + '</span>' +
    '<span class="lbl" style="left:100%">' + px(hi) + '</span>' +
    '<div class="track"></div>' +
    '<div class="band" style="left:' + pos(st.p25) + '%;width:' + (pos(st.p75) - pos(st.p25)) + '%"></div>' +
    '<div class="mid" style="left:' + pos(st.med) + '%"></div>' +
    '</div>';
}
function renderForecast() {
  var box = $('forecastBox'); if (!box) return;
  if (!S.candles.length) { box.innerHTML = '<span class="muted">Load a symbol first.</span>'; return; }
  var price = last(S.ind.closes);
  var unit = tfUnit();
  var s1 = kCandleStats(S.candles, 1), s2 = kCandleStats(S.candles, 2), s5 = kCandleStats(S.candles, 5);
  if (!s1) { box.innerHTML = '<span class="muted">Not enough history for a forecast.</span>'; return; }
  function row(lab, st) {
    if (!st) return '';
    return '<div style="margin:10px 0 16px"><div class="small"><b>' + lab + '</b> · <span class="' + (st.up >= 50 ? 'up' : 'dn') + '">' + st.up.toFixed(0) + '% up</span> · typical ' + (st.med >= 0 ? '+' : '') + (st.med * 100).toFixed(2) + '%</div>' + rangeBar(price, st) +
      '<div class="muted small">80% of cases landed between ' + fmtPriceInr(price * (1 + st.p10), (S.meta && S.meta.currency) || '') + ' and ' + fmtPriceInr(price * (1 + st.p90), (S.meta && S.meta.currency) || '') + ' (n=' + st.n + ')</div></div>';
  }
  box.innerHTML = row('Next ' + unit + ' (tomorrow)', s1) + row('Next 2 ' + unit + 's (day after)', s2) + row('Next 5 ' + unit + 's', s5) +
    '<p class="muted small">These are historical frequency ranges — the middle bar is where half of past outcomes landed. A single day can easily land outside the 80% band (it happens 1 in 5 times).</p>';
}
function renderHold() {
  var box = $('holdBox'); if (!box) return;
  var entry = parseFloat($('plEntry').value), stop = parseFloat($('plStop').value), target = parseFloat($('plTarget').value);
  var dir = $('plDir').value === 'long' ? 1 : -1;
  if (!entry || !stop || !target) { box.innerHTML = '<span class="muted">Set entry, stop and target (or press Auto plan).</span>'; return; }
  var sim = simulateHold(S.candles, Math.abs(entry - stop), Math.abs(target - entry), dir, 150);
  if (!sim || sim.winProb == null) { box.innerHTML = '<span class="muted">Not enough history to simulate this plan.</span>'; return; }
  var unit = tfUnit();
  function cell(lab, val, cls) { return '<div class="kv"><span>' + lab + '</span><b class="' + (cls || '') + '">' + val + '</b></div>'; }
  box.innerHTML =
    cell('Chance target hit before stop', sim.winProb.toFixed(0) + '%', sim.winProb >= 50 ? 'up' : 'dn') +
    cell('Expected value', (sim.expR >= 0 ? '+' : '') + sim.expR.toFixed(2) + 'R per trade', sim.expR >= 0 ? 'up' : 'dn') +
    cell('Median hold if it works', sim.medWinHold != null ? sim.medWinHold + ' ' + unit + 's' : '—') +
    cell('Median hold if it fails', sim.medLossHold != null ? sim.medLossHold + ' ' + unit + 's' : '—') +
    cell('Winners done within 5', sim.within[5].toFixed(0) + '%') +
    cell('Winners done within 10', sim.within[10].toFixed(0) + '%') +
    cell('Winners done within 20', sim.within[20].toFixed(0) + '%') +
    '<p class="muted small">Simulated from ' + (sim.wins + sim.losses) + ' historical entries with this exact stop/target distance (' + sim.wins + ' wins, ' + sim.losses + ' losses, ' + sim.open + ' still open at the end). If your setup takes far longer than the median, the premise is probably broken — consider exiting.</p>';
}
function recalcPlan() {
  if (!$('planGrid') || !S.candles.length) return;
  var cur = (S.meta && S.meta.currency) || '';
  var price = (S.meta && S.meta.price != null && isFinite(S.meta.price) && S.meta.price > 0) ? S.meta.price : last(S.ind.closes);
  var entry = parseFloat($('plEntry').value), stop = parseFloat($('plStop').value), target = parseFloat($('plTarget').value);
  var dir = $('plDir').value === 'long' ? 1 : -1;
  function cell(lab, val, cls) { return '<div class="btstat"><small>' + lab + '</small><b class="' + (cls || '') + '">' + val + '</b></div>'; }
  var plan = S.tradePlan;
  var setupTxt = '';
  if (plan && plan.main) {
    if (plan.dir === 0) setupTxt = 'WAIT — conditional ' + (dir > 0 ? 'long' : 'short') + ' breakout only (no directional call)';
    else if (plan.dir === dir) setupTxt = 'Matches analysis bias (' + (plan.dir > 0 ? 'long' : 'short') + ')';
    else setupTxt = 'Custom — opposite to analysis bias (' + (plan.dir > 0 ? 'long' : 'short') + ')';
  }
  var html = cell('Live price', fmtPriceInr(price, cur), '') + cell('Direction', dir > 0 ? 'LONG' : 'SHORT', dir > 0 ? 'up' : 'dn');
  if (setupTxt) html += cell('Setup', setupTxt, plan && plan.dir !== 0 && plan.dir === dir ? 'up' : '');
  if (entry && stop && target) {
    var risk = Math.abs(entry - stop), rew = Math.abs(target - entry);
    var rr = risk > 0 ? rew / risk : 0;
    html += cell('Entry', fmtPriceInr(entry, cur)) +
      cell('Stop-loss', fmtPriceInr(stop, cur), 'dn') +
      cell('Target', fmtPriceInr(target, cur), 'up') +
      cell('Reward : Risk', '1 : ' + rr.toFixed(1), rr >= 2 ? 'up' : rr >= 1 ? '' : 'dn') +
      cell('Distance to stop', ((Math.abs(price - stop) / price) * 100).toFixed(2) + '%');
    var sim = simulateHold(S.candles, risk, rew, dir, 150);
    if (sim && sim.winProb != null) html += cell('Chance target before stop', sim.winProb.toFixed(0) + '%', sim.winProb >= 50 ? 'up' : 'dn');
  }
  $('planGrid').innerHTML = html;
  renderForecast(); renderHold();
}
function autoPlan() {
  if (!S.candles.length) { toast('Load a symbol first'); return; }
  S._planManual = false;
  var price = last(S.ind.closes), atr = last(S.ind.atr) || price * 0.02;
  var plan = S.tradePlan || buildTradePlan(S.candles, S.ind, S.scores, S.chances, S.ai);
  var pl = plan && plan.main ? plan.main : null;
  var dir = pl ? pl.dir : ((S.scores && S.scores.overall < 0) ? -1 : 1);
  var entry = pl ? pl.trigger : price;
  var stop = pl ? pl.stop : entry - dir * 2 * atr;
  var target = pl ? pl.target1 : entry + dir * 4 * atr;
  $('plDir').value = dir > 0 ? 'long' : 'short';
  $('plEntry').value = +entry.toFixed(entry >= 1 ? 2 : 6);
  $('plStop').value = +stop.toFixed(stop >= 1 ? 2 : 6);
  $('plTarget').value = +target.toFixed(target >= 1 ? 2 : 6);
  recalcPlan();
}
/* ---------- time machine UI ---------- */
function tmUsePlan() {
  if (!S.candles.length) { toast('Load a symbol first'); return; }
  if (!$('plEntry').value) autoPlan();
  $('tmEntry').value = $('plEntry').value;
  $('tmStop').value = $('plStop').value;
  $('tmTarget').value = $('plTarget').value;
  $('tmDir').value = $('plDir').value;
}
function runTimeMachine() {
  if (!S.candles.length) { toast('Load a symbol first'); return; }
  if (!$('tmEntry').value || !$('tmStop').value || !$('tmTarget').value) tmUsePlan();
  var entry = parseFloat($('tmEntry').value), stop = parseFloat($('tmStop').value), target = parseFloat($('tmTarget').value);
  var dir = $('tmDir').value === 'long' ? 1 : -1;
  if (!entry || !stop || !target) { toast('Enter entry, stop and target'); return; }
  if ((dir > 0 && !(stop < entry && entry < target)) || (dir < 0 && !(target < entry && entry < stop))) {
    toast(dir > 0 ? 'Long needs stop < entry < target' : 'Short needs target < entry < stop');
    return;
  }
  var mc = monteCarlo(S.candles, entry, stop, target, dir, +$('tmHorizon').value, +$('tmReplays').value, 19);
  if (!mc) { $('tmStats').textContent = 'Not enough candles for a replay on this timeframe.'; return; }
  function cell(l, v, c) { return '<div class="btstat"><small>' + l + '</small><b class="' + (c || '') + '">' + v + '</b></div>'; }
  $('tmStats').innerHTML =
    cell('Target first', mc.win.toFixed(1) + '%', mc.win >= 50 ? 'up' : '') +
    cell('Stop first', mc.loss.toFixed(1) + '%', 'dn') +
    cell('Neither by horizon', mc.flat.toFixed(1) + '%') +
    cell('Expected R per trade', (mc.expR >= 0 ? '+' : '') + mc.expR.toFixed(2) + 'R', mc.expR >= 0 ? 'up' : 'dn') +
    cell('Median R', (mc.p50 >= 0 ? '+' : '') + mc.p50.toFixed(2) + 'R') +
    cell('Bad case (5%)', mc.p5.toFixed(2) + 'R', 'dn') +
    cell('Good case (95%)', '+' + mc.p95.toFixed(2) + 'R', 'up') +
    cell('Reward : Risk', '1 : ' + (mc.reward / mc.risk).toFixed(1));
  drawHistogram($('tmHist'), mc.hist, mc.histLo, mc.histHi);
  drawFan($('tmFan'), mc.bands, entry);
  var sim = simulateHold(S.candles, Math.abs(entry - stop), Math.abs(target - entry), dir, Math.max(120, mc.horizon * 2));
  $('tmHistory').innerHTML = sim && sim.winProb != null
    ? '📜 Same stop/target distances in history: target hit before stop <b>' + sim.winProb.toFixed(0) + '%</b> of the time (' + sim.wins + 'W / ' + sim.losses + 'L), expected ' + (sim.expR >= 0 ? '+' : '') + sim.expR.toFixed(2) + 'R, median hold ' + sim.medWinHold + ' candles. ' + mc.replays.toLocaleString() + ' Monte Carlo replays over ' + mc.horizon + ' candles.'
    : '📜 Not enough history to replay this setup.';
}

function resetPanels(title) {
  $('gaugeArc').style.strokeDashoffset = '283';
  $('gaugeScore').textContent = '—'; $('gaugeScore').style.color = '';
  $('gaugeVerdict').textContent = title || 'no data';
  ['hzIntra', 'hzSwing', 'hzLong'].forEach(function (id) { $(id).textContent = '—'; });
  ['hzIntraWhy', 'hzSwingWhy', 'hzLongWhy'].forEach(function (id) { $(id).textContent = ''; });
  $('reasonsList').innerHTML = '<li class="muted">Load a valid symbol to see analysis.</li>';
  $('indicatorGrid').innerHTML = '<span class="muted">—</span>';
  $('statGrid').innerHTML = '<span class="muted">—</span>';
  $('patternList').innerHTML = '<span class="muted">—</span>';
  ['pivotBox', 'cprBox', 'swingBox', 'periodBox', 'roundBox', 'atrBox', 'confluenceBox', 'lvSummary'].forEach(function (id) { var el = $(id); if (el) el.innerHTML = id === 'pivotBox' || id === 'swingBox' || id === 'atrBox' ? '<span class="muted">—</span>' : ''; });
  S.levelData = null;
  S.tradePlan = null;
  $('probMain').innerHTML = '<span class="muted">Load a valid symbol to estimate up/down chances.</span>';
  $('probEvidence').innerHTML = '';
  $('adviceBox').innerHTML = '<span class="muted">—</span>';
  $('planGrid').innerHTML = '<span class="muted">Load a valid symbol, then press “Auto plan”.</span>';
  $('forecastBox').innerHTML = '<span class="muted">—</span>';
  $('holdBox').innerHTML = '<span class="muted">—</span>';
  $('symPrice').textContent = '—';
  $('symChange').innerHTML = '';
  $('symMeta').innerHTML = '';
  $('btStats').textContent = 'Load a valid symbol first, then run the test.';
  // Clear symbol-specific AI / last-candle / simple-view state so a not-found
  // symbol can never show the previous symbol's numbers or AI verdict.
  S._lastCandleData = null;
  var lcAi = $('lcAiCard'); if (lcAi) { lcAi.hidden = true; lcAi.innerHTML = ''; }
  var lcBox = $('lastCandlesBox'); if (lcBox) lcBox.innerHTML = '<span class="muted small">Load a symbol to see the last candles and their next-candle predictions with exact timings.</span>';
  var sNextRow = $('simpleNextRow'); if (sNextRow) sNextRow.hidden = true;
  var sLevels = $('simpleLevels'); if (sLevels) { sLevels.hidden = true; sLevels.innerHTML = ''; }
  var sSym = $('simpleSym'); if (sSym) sSym.textContent = '—';
  var sPrice = $('simplePrice'); if (sPrice) sPrice.textContent = '—';
  var sChg = $('simpleChange'); if (sChg) sChg.innerHTML = '';
  var sSig = $('simpleSignal'); if (sSig) sSig.className = 'simplesignal';
  var sIcon = $('simpleSignalIcon'); if (sIcon) sIcon.textContent = '⏳';
  var sSigTxt = $('simpleSignalText'); if (sSigTxt) sSigTxt.textContent = 'No data';
  var sAdv = $('simpleAdviceText'); if (sAdv) sAdv.textContent = 'Load a valid symbol to see the simple read.';
  ['simpleTarget', 'simpleStop', 'simplePred', 'simpleChance', 'simpleAiPred', 'simpleAiMove', 'simpleAiAcc', 'simpleNextTime'].forEach(function (id) { var el = $(id); if (el) el.textContent = '—'; });
  var sAdvBox = $('simpleAdvice'); var sPat = sAdvBox && sAdvBox.querySelector ? sAdvBox.querySelector('.simplepattern') : null; if (sPat && sPat.parentNode) sPat.parentNode.removeChild(sPat);
  var sNews = $('simpleNews'); if (sNews) sNews.innerHTML = '<span class="muted small">Load a valid symbol to see news.</span>';
  var av = $('aiVerdict'); if (av) { av.className = 'aipill wait'; av.textContent = '🤖 ⏳ NO VERDICT'; av.setAttribute('aria-expanded', 'false'); }
  var avd = $('aiVerdictDetail'); if (avd) { avd.hidden = true; avd.innerHTML = ''; }
  var ic = $('intradayCard'); if (ic) ic.innerHTML = '<b>Intraday Entry / Exit</b><div class="muted small">Load a symbol…</div>';
  S._icSig = null;
  resetInvestorChecklist();
}

/* ---------- symbol suggestions (for not-found errors) ---------- */
function levenshtein(a, b) {
  var m = a.length, n = b.length, dp = [];
  for (var i = 0; i <= m; i++) { dp[i] = [i]; }
  for (var j = 0; j <= n; j++) dp[0][j] = j;
  for (var x = 1; x <= m; x++) for (var y = 1; y <= n; y++) {
    dp[x][y] = Math.min(dp[x - 1][y] + 1, dp[x][y - 1] + 1, dp[x - 1][y - 1] + (a[x - 1] === b[y - 1] ? 0 : 1));
  }
  return dp[m][n];
}
function cryptoSuggestions(bare) {
  bare = String(bare || '').toUpperCase().replace(/USDT$/, '').replace(/[^A-Z0-9]/g, '');
  var pool = (S.exchangeSymbols && S.exchangeSymbols.length > 50) ? S.exchangeSymbols : CRYPTO_POPULAR.map(function (x) { return x[0]; });
  var bases = pool.filter(function (s) { return /USDT$/.test(s); }).map(function (s) { return s.replace(/USDT$/, ''); });
  var out = [], seen = {};
  function push(b) { if (b && !seen[b]) { seen[b] = 1; out.push(b); } }
  if (bases.indexOf(bare) >= 0) push(bare);
  bases.filter(function (b) { return b.indexOf(bare) === 0; }).sort().slice(0, 4).forEach(push);
  bases.filter(function (b) { return b.indexOf(bare) > 0; }).sort().slice(0, 3).forEach(push);
  if (bare) {
    var scored = bases.map(function (b) { return { b: b, d: levenshtein(bare, b) }; })
      .filter(function (x) { return x.d <= Math.max(2, Math.floor(bare.length / 2)); })
      .sort(function (a, b2) { return a.d - b2.d; }).slice(0, 3);
    scored.forEach(function (x) { push(x.b); });
  }
  ['BTC', 'ETH', 'SOL'].forEach(push);
  return out.slice(0, 5).map(function (b) { return b + 'USDT'; });
}
function stockSuggestions(q) {
  q = String(q || '').toUpperCase();
  var out = [];
  STOCK_UNIVERSE.forEach(function (x) { if (x[0].toUpperCase().indexOf(q) >= 0 || x[1].toUpperCase().indexOf(q) >= 0) out.push(x[0]); });
  if (!out.length) {
    var scored = STOCK_UNIVERSE.map(function (x) { return { s: x[0], d: levenshtein(q.replace(/\.NS$/, ''), x[0].replace(/\.NS$/, '')) }; })
      .sort(function (a, b) { return a.d - b.d; }).slice(0, 4);
    scored.forEach(function (x) { out.push(x.s); });
  }
  return out.slice(0, 5);
}
function friendlyErrorHTML(mode, symbol, message) {
  var reason = 'Price data could not load. Check your internet, then tap Refresh. The market may also be closed.';
  var m = String(message || '');
  if (/invalid symbol/i.test(m)) reason = mode === 'crypto' ? 'This USDT pair does not exist on Binance (it may be delisted, or traded against a different quote).' : 'This symbol was not found.';
  else if (/HTTP 400/.test(m)) reason = 'This name was not found. Check the spelling, or tap a suggestion below.';
  else if (/HTTP 404/.test(m)) reason = 'This name was not found. Check the spelling, or tap a suggestion below.';
  else if (m) reason = m.replace(/^\{"code".*$/, 'Data-source error.').slice(0, 160);
  var sugs = mode === 'crypto' ? cryptoSuggestions(symbol) : mode === 'mcom' ? mcomSuggestions(symbol) : stockSuggestions(symbol);
  var chips = sugs.map(function (s) {
    var lab = mode === 'crypto' ? s.replace(/USDT$/, '') : mode === 'mcom' ? mcomName(s) : s.replace('.NS', '');
    return '<button data-sym="' + esc(s) + '" data-mode="' + mode + '">' + esc(lab) + '</button>';
  }).join('');
  return '⚠️ Could not load <b>' + esc(symbol) + '</b><br><span class="small">' + esc(reason) + '</span>' +
    (chips ? '<br><br><b>Did you mean:</b><div class="errchips">' + chips + '</div>' : '') +
    '<br><span class="small muted">Tap a suggestion, or type a different symbol above and press Analyze.</span>';
}
function showSymbolNotFound(mode, symbol, message) {
  S.mode = mode; S.symbol = symbol;
  S.candles = []; S.meta = {}; S.ind = {}; S.scores = null; S.chances = null; S.suggestions = null; S.patterns = []; S.ai = null; S.tradePlan = null;
  S.newsSentiment = null; S.viewEnd = -1; S.hoverIdx = -1; S._view = null; S._stockCands = [];
  setModeUI();
  $('searchInput').value = symbol;
  resetPanels('not found');
  $('symTitle').textContent = mode === 'crypto' ? String(symbol).replace(/USDT$/, '') + ' / USDT' : mode === 'mcom' ? mcomName(symbol) : symbol;
  $('symName').textContent = 'Symbol not found — pick a suggestion';
  setLiveBadge('NOT FOUND'); S.lastTickAt = 0;
  showChartMsg(friendlyErrorHTML(mode, symbol, message));
  drawChart();
}

/* ---------- future price prediction (next candle range + targets) ---------- */
function pricePrediction(candles, ind, scores, chances, ai) {
  var c = last(candles), price = c.c, atr = last(ind.atr);
  var cur = (typeof S !== 'undefined' && S.meta && S.meta.currency) || '';
  var upPct = chances && chances.horizons ? chances.horizons[1].p : (ai && ai.current ? Math.round(ai.current.p1 * 100) : 50);
  var out = { price: price, up: upPct, down: 100 - upPct, targetUp: null, targetDown: null, target: null, stop: null, signal: 'wait', advice: '', pattern: '', ai: null, expectedMovePct: null, expectedMove5Pct: null, dir: 0, plan: null, trigger: null, chance: null };
  if (!atr || atr <= 0) return out;
  var r1 = price + 1.5 * atr, s1 = price - 1.5 * atr;
  out.targetUp = r1; out.targetDown = s1;

  // One unified trade plan drives signal, trigger, stop-loss, targets and historical chance.
  var plan = buildTradePlan(candles, ind, scores, chances, ai);
  out.plan = plan;
  if (plan && plan.main) {
    var main = plan.main;
    out.dir = plan.dir;
    out.target = main.target1;
    out.stop = main.stop;
    out.trigger = main.trigger;
    out.chance = main.chance;
    out.signal = plan.dir > 0 ? 'buy' : plan.dir < 0 ? 'sell' : 'wait';
    if (plan.dir > 0) {
      out.advice = 'Lean is up — wait for the entry trigger (close above ' + fmtPriceTxt(main.trigger, cur) + '), then stop-loss ' + fmtPriceTxt(main.stop, cur) + ' and target ' + fmtPriceTxt(main.target1, cur) + '.';
    } else if (plan.dir < 0) {
      out.advice = 'Lean is down — wait for the entry trigger (close below ' + fmtPriceTxt(main.trigger, cur) + '), then stop-loss ' + fmtPriceTxt(main.stop, cur) + ' and target ' + fmtPriceTxt(main.target1, cur) + '.';
    } else {
      out.advice = 'Signals are mixed — no directional call yet. Long breakout plan: close above ' + fmtPriceTxt(plan.bull.trigger, cur) + ' (stop ' + fmtPriceTxt(plan.bull.stop, cur) + ', target ' + fmtPriceTxt(plan.bull.target1, cur) + (plan.bull.chance != null ? ', past hit ' + plan.bull.chance + '%' : '') + '). Short breakdown plan: close below ' + fmtPriceTxt(plan.bear.trigger, cur) + ' (stop ' + fmtPriceTxt(plan.bear.stop, cur) + ', target ' + fmtPriceTxt(plan.bear.target1, cur) + (plan.bear.chance != null ? ', past hit ' + plan.bear.chance + '%' : '') + ').';
    }
  }
  // AI model (previous data → current candle → upcoming move)
  var expAtr = ai && ai.current ? ai.current.swingAtr1 : null;
  if (ai && ai.current) {
    var v1p = ai.validation.h1 || {}, v5p = ai.validation.h5 || null;
    out.expectedMovePct = ai.current.expPct1 != null ? Math.round(ai.current.expPct1 * 100) / 100 : null;
    out.expectedMove5Pct = ai.current.expPct5 != null ? Math.round(ai.current.expPct5 * 100) / 100 : null;
    out.ai = {
      p1: Math.round(ai.current.p1 * 100), p5: Math.round(ai.current.p5 * 100),
      baseP1: Math.round((ai.current.base1 || 0.5) * 100), baseP5: Math.round((ai.current.base5 || 0.5) * 100),
      valAcc: v1p.acc != null ? v1p.acc : null, baseAcc: v1p.baseAcc != null ? v1p.baseAcc : null,
      valAcc5: v5p && v5p.acc != null ? v5p.acc : null, baseAcc5: v5p && v5p.baseAcc != null ? v5p.baseAcc : null,
      skill: v1p.brierSkill != null ? v1p.brierSkill : null, auc: v1p.auc != null ? v1p.auc : null,
      rangeR2: v1p.rangeR2 != null ? v1p.rangeR2 : 0,
      proven: !!ai.current.edge1,
      nVal: v1p.nVal != null ? v1p.nVal : 0, samples: ai.samples1,
      expPct1: out.expectedMovePct, expPct5: out.expectedMove5Pct,
      drivers: ai.current.drivers || []
    };
    var aiRelNow = aiPlainReliability(ai);
    var aiDirNow = aiPlainDirection(ai.current.p1);
    var aiDirSentence = aiDirNow.dir === 'flat'
      ? 'AI sees no clear direction for the next candle (basically a coin flip)'
      : 'AI ' + aiDirNow.text + ' for the next candle';
    var aiProvenNow = !!ai.current.edge1;
    var aiOpposesPlan = out.dir !== 0 && ((out.dir > 0 && aiDirNow.dir === 'down') || (out.dir < 0 && aiDirNow.dir === 'up'));
    if (!aiProvenNow && aiOpposesPlan) {
      out.advice += ' Unproven AI model ' + aiDirNow.text + ' — no proven edge, so it does not override the plan above.';
    } else if (!aiProvenNow && aiDirNow.dir !== 'flat') {
      out.advice += ' Unproven AI model ' + aiDirNow.text + ' (weak, no proven edge — the plan above is driven by trend and historical odds).';
    } else {
      out.advice += ' ' + aiDirSentence + ', typical move ±' + (out.expectedMovePct != null ? Math.abs(out.expectedMovePct).toFixed(2) + '%' : '—') + '.';
    }
    out.advice += ' ' + (aiRelNow ? 'Checked on ' + aiRelNow.n + ' unseen past candles: right ' + aiRelNow.acc + '% vs ' + aiRelNow.base + '% baseline — ' + aiRelNow.label.toLowerCase() + '.' : '');
  }
  var memNowPp = activeAiMemory();
  if (memNowPp && memNowPp.n >= 8) {
    out.advice += ' Server memory (' + memNowPp.n + ' resolved forecasts): right ' + (memNowPp.acc != null ? memNowPp.acc : '—') + '% vs ' + (memNowPp.baseAcc != null ? memNowPp.baseAcc : '—') + '% baseline — ' + (memNowPp.proven ? 'meets the skill gate' : 'not yet a proven edge') + (chances && chances.memory && chances.memory.applied ? ', calibration trim ' + (chances.memory.adjPp >= 0 ? '+' : '') + chances.memory.adjPp + ' pp applied' : '') + '.';
  }

  var patSlice = candles.slice(Math.max(0, candles.length - 6));
  var pats = detectPatterns(patSlice, 4);
  if (pats.length) {
    var best = pats[0];
    var age = patSlice.length - 1 - best.idx;
    out.pattern = best.name + (age > 0 ? ' (' + age + ' bar' + (age > 1 ? 's' : '') + ' ago)' : '');
    if (out.pattern.length > 60) out.pattern = out.pattern.slice(0, 57) + '…';
  }
  return out;
}

/* ---------- simple view panel ---------- */
/* One plain next action for the Simple view (regression-tested). */
function simpleNextAction(cls, state) {
  state = String(state || '');
  if (/MARKET CLOSED/.test(state)) return 'Next: do nothing. Wait for the market to reopen, then check the fresh price.';
  if (cls && cls.indexOf('take') === 0) return 'Next: only if you enter, keep the stop-loss below and mark your position in the Entry / Exit card so exit alerts can protect you.';
  if (cls === 'notrade' || /NO-TRADE|not updating/.test(state)) return 'Next: do not enter. Wait until the price is updating again.';
  if (/GET READY/.test(state)) return 'Next: get ready, but enter only if this candle closes beyond the entry trigger.';
  return 'Next: do nothing now. Check again after the next candle close, or when price reaches the entry trigger.';
}
function simpleFreshText(bucket, tickAt, age) {
  var t = tickAt ? fmtIstHms(tickAt) + ' IST' : '';
  if (bucket === 'closed') return '🔒 MARKET CLOSED' + (t ? ' · last price ' + t : '');
  if (bucket === 'stale') return '⚠ PRICE NOT UPDATING' + (t ? ' · last tick ' + t : '');
  if (bucket === 'delayed') return '⏳ DELAYED' + (age != null && age < 9000 ? ' ' + Math.round(age) + 's' : '') + (t ? ' · ' + t : '');
  if (bucket === 'live') return '🟢 LIVE' + (t ? ' · ' + t : '');
  return '⏳ Loading fresh price…';
}
function simpleSourceText(mode) {
  if (mode === 'stock') return 'Source: Yahoo relay — not direct NSE';
  if (mode === 'mcom') return 'Source: TradingView relay — not direct MCX';
  return 'Source: Binance / Bybit';
}
/* Copyable one-screen plan (trader/scalper): verdict + levels + honesty. */
function planCopyText(o) {
  o = o || {};
  return [o.symbol || 'Symbol', o.price ? 'Price: ' + o.price : '', o.verdict || 'WAIT',
    o.entry ? 'Entry trigger: ' + o.entry : '', o.stop ? 'Stop-loss: ' + o.stop : '',
    o.target ? 'Target: ' + o.target : '', o.next || '',
    'Past results are not a guarantee. Educational only, not financial advice.']
    .filter(Boolean).join('\n');
}
/* Portfolio totals must never sum different currencies together. */
function currencyTotals(rows) {
  var out = {};
  (rows || []).forEach(function (r) {
    if (!r || !r.cur || !isFinite(r.cost) || !isFinite(r.val)) return;
    if (!out[r.cur]) out[r.cur] = { cost: 0, val: 0, pnl: 0 };
    out[r.cur].cost += r.cost; out[r.cur].val += r.val; out[r.cur].pnl += r.val - r.cost;
  });
  return out;
}
function renderSimpleView() {
  var panel = $('simplePanel'); if (!panel) return;
  if (!S.simpleView) { panel.hidden = true; return; }
  panel.hidden = false;
  var c = last(S.candles); if (!c) return;
  var m = S.meta, cur = m.currency || '', price = m.price != null ? m.price : c.c;
  var prevClose = m.prevClose != null ? m.prevClose : (S.candles.length > 1 ? S.candles[S.candles.length - 2].c : c.o);
  var chg = prevClose ? (price - prevClose) / prevClose * 100 : 0;
  var pred = pricePrediction(S.candles, S.ind, S.scores, S.chances, S.ai);

  $('simpleSym').textContent = (m.name || S.symbol) + ' · ' + S.tf.toUpperCase();
  $('simplePrice').innerHTML = '<span class="liveprice-dot" aria-hidden="true"></span>' + esc(fmtPrice(price, cur)) + (S.usdInr && cur !== '₹' ? ' <small class="inr-note">≈ ₹' + (price * S.usdInr).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '</small>' : '');
  $('simpleChange').innerHTML = '<span class="' + (chg >= 0 ? 'up' : 'dn') + '">' + (chg >= 0 ? '▲' : '▼') + ' ' + fmtPct(chg, true) + '</span>';

  /* One decision only: Simple shows the same authoritative verdict as the
     AI pill / Entry-Exit card (WAIT / TAKE POSITION / NO TRADE / CLOSED),
     never a second conflicting BUY/SELL signal. */
  var v = S._verdict || null;
  var sigEl = $('simpleSignal');
  var sigCls = v ? (v.cls.indexOf('take') === 0 ? (v.cls.indexOf('short') >= 0 ? 'sell' : 'buy') : v.cls === 'notrade' ? 'sell' : 'wait')
    : (pred.signal === 'buy' ? 'buy' : pred.signal === 'sell' ? 'sell' : 'wait');
  sigEl.className = 'simplesignal ' + sigCls;
  $('simpleSignalIcon').textContent = v && v.cls.indexOf('take') === 0 ? '✅' : v && v.cls === 'notrade' ? '⛔' : '⏳';
  $('simpleSignalText').textContent = v ? v.verdict.replace(/^[^A-Z]*AI VERDICT:\s*/, '') : 'WAIT — loading fresh price…';
  $('simpleAdviceText').textContent = (v && v.why) ? v.why : (pred.advice || 'Loading analysis…');
  var nextEl = $('simpleNext');
  if (nextEl) nextEl.textContent = simpleNextAction(v ? v.cls : 'wait', v ? v.state : '');
  var freshEl = $('simpleFresh');
  if (freshEl) {
    var tickAtS = S.lastTickAt || (m && m.liveTime) || 0;
    var ageS = tickAtS ? Math.max(0, Math.floor((Date.now() - tickAtS) / 1000)) : 9999;
    freshEl.textContent = simpleFreshText(typeof currentFreshness === 'function' ? currentFreshness(ageS) : 'loading', tickAtS, ageS) + ' · ' + simpleSourceText(S.mode);
  }

  var pl = pred.plan && pred.plan.main ? pred.plan.main : null;
  var isDir = !!(pred.plan && pred.plan.dir !== 0);
  var dirWord = pl ? (pl.dir > 0 ? 'long' : 'short') : '';
  var tLab = $('simpleTargetLab'), sLab = $('simpleStopLab');
  if (tLab) tLab.textContent = isDir ? 'Next target (' + dirWord + ')' : (pl ? 'Next target (' + dirWord + ' breakout)' : 'Next target');
  if (sLab) sLab.textContent = isDir ? 'Stop loss (' + dirWord + ')' : (pl ? 'Stop loss (' + dirWord + ' breakout)' : 'Stop loss');
  var dirTarget = pl ? pl.target1 : (pred.target != null ? pred.target : pred.targetUp);
  var dirStop = pl ? pl.stop : pred.stop;
  $('simpleTarget').textContent = dirTarget != null ? fmtPriceTxt(dirTarget, cur) : '—';
  $('simpleStop').textContent = dirStop != null ? fmtPriceTxt(dirStop, cur) : '—';
  var entryEl = $('simpleEntry'), entryLab = $('simpleEntryLab');
  if (entryEl) entryEl.textContent = pl && pl.trigger != null ? fmtPriceTxt(pl.trigger, cur) : '—';
  if (entryLab) entryLab.textContent = 'Entry trigger' + (pl ? ' · candle close ' + (pl.dir > 0 ? 'above' : 'below') : '');
  var hitEl = $('simpleHit');
  if (hitEl) {
    var laS = null, lfS = null;
    try { laS = localAcc(); } catch (e) {}
    try { lfS = storage('mp_local_acc_live', {})[S.mode + '|' + S.symbol + '|' + S.tf] || null; } catch (e) {}
    hitEl.textContent = hitRateLine(S.tradePlan && S.tradePlan.main ? S.tradePlan.main : pl, laS, lfS,
      S.chances && S.chances.memory ? S.chances.memory.selective : null,
      S.chances && S.chances.memory ? S.chances.memory : null);
  }
  var chEl = $('simpleChance');
  if (chEl) chEl.textContent = pl && pl.chance != null ? pl.chance + '% target before stop (history)' : '—';
  $('simplePred').textContent = pred.up != null ? '▲ ' + pred.up + '% up · ▼ ' + pred.down + '% down' : '—';
  var aiPredEl = $('simpleAiPred'), aiMoveEl = $('simpleAiMove'), aiAccEl = $('simpleAiAcc');
  var aiRel = pred.ai ? aiPlainReliability(S.ai) : null;
  if (aiPredEl) {
    if (pred.ai) {
      var dAi = aiPlainDirection(pred.ai.p1 / 100);
      var dAi5 = aiPlainDirection(pred.ai.p5 / 100);
      var dAiArrow = dAi.dir === 'up' ? '▲ ' : dAi.dir === 'down' ? '▼ ' : '◆ ';
      aiPredEl.textContent = dAiArrow + dAi.text + ' · next 5 candles: ' + dAi5.text + (pred.ai.proven ? '' : ' · no proven edge');
    } else aiPredEl.textContent = '— needs 90+ candles';
  }
  if (aiMoveEl) aiMoveEl.textContent = pred.expectedMovePct != null ? '±' + Math.abs(pred.expectedMovePct).toFixed(2) + '% next candle · ±' + (pred.expectedMove5Pct != null ? Math.abs(pred.expectedMove5Pct).toFixed(2) : '—') + '% over 5 (typical range)' : '—';
  if (aiAccEl) {
    if (!pred.ai) aiAccEl.textContent = '—';
    else if (pred.ai.valAcc != null && pred.ai.baseAcc != null) aiAccEl.textContent = 'Right ' + pred.ai.valAcc + '% vs ' + pred.ai.baseAcc + '% baseline on ' + pred.ai.nVal + ' unseen past candles · ' + (aiRel ? aiRel.label.toLowerCase() : (pred.ai.proven ? 'proven edge' : 'no proven edge')) + (aiRel && !aiRel.proven ? ' (close to coin flip)' : '');
    else aiAccEl.textContent = 'Not enough history to test yet';
  }

  var lvBox = $('simpleLevels');
  if (lvBox) {
    var ld = S.levelData;
    if (ld && ld.key === levelKey() && ld.cpr) {
      var cpr = ld.cpr;
      var biasTxt = price > cpr.TC ? 'Above CPR' : price < cpr.BC ? 'Below CPR' : 'Inside CPR';
      lvBox.hidden = false;
      lvBox.innerHTML =
        '<div class="simpletarget"><span>Nearest support</span><b class="up">' + (ld.nearestBelow ? fmtPriceInr(ld.nearestBelow.price, cur) : '—') + '</b></div>' +
        '<div class="simpletarget"><span>Nearest resistance</span><b class="dn">' + (ld.nearestAbove ? fmtPriceInr(ld.nearestAbove.price, cur) : '—') + '</b></div>' +
        '<div class="simpletarget"><span>CPR bias</span><b>' + biasTxt + '</b></div>';
    } else { lvBox.hidden = true; }
  }

  var box = $('simpleNews');
  var topHtml = '';
  if (S.topSpecialists && S.topSpecialists.length) {
    topHtml = '<div class="topspec"><b>🏆 Top AI specialists</b> ' + S.topSpecialists.map(function (v, i) {
      return '<span class="topspec-chip">' + (i + 1) + '. ' + esc(v.label || v.name) + (v.upPct != null ? ' · past up ' + v.upPct + '%' : '') + (v.acc != null ? ' · right ' + v.acc + '%' : '') + '</span>';
    }).join(' ') + '</div>';
  }
  var sentHtml = S.newsSentiment ? '<div class="muted small">📰 News sentiment (AI checked): <b>' + esc(S.newsSentiment.label || 'mixed') + '</b> · ' + S.newsSentiment.pos + ' positive / ' + S.newsSentiment.neg + ' negative headlines</div>' : '';
  if (S.newsSentiment && S.newsListHtml) { box.innerHTML = topHtml + sentHtml + S.newsListHtml; }
  else { box.innerHTML = topHtml + '<span class="muted small">Loading news…</span>'; }

  var existing = $('simpleAdvice');
  if (existing && existing.querySelector) {
    var patWrap = existing.querySelector('.simplepattern');
    if (pred.pattern) {
      var patHtml = '<div style="margin-top:8px;padding:8px;border-radius:8px;background:color-mix(in srgb,var(--ac) 10%,transparent);border:1px solid color-mix(in srgb,var(--ac) 25%,transparent);font-size:12.5px"><span style="color:var(--ac);font-weight:800">Pattern:</span> ' + esc(pred.pattern) + '</div>';
      if (!patWrap) {
        patWrap = document.createElement('div'); patWrap.className = 'simplepattern'; existing.appendChild(patWrap);
      }
      patWrap.innerHTML = patHtml;
    } else if (patWrap && patWrap.parentNode) {
      patWrap.parentNode.removeChild(patWrap);
    }
  }
}

function renderAll() {
  S.ind = computeIndicators(S.candles);
  S.scores = scoreAll(S.candles, S.ind, S.tf);
  if (S.tf === '1d') S.dailyContext = { key: S.mode + '|' + S.symbol, candles: S.candles, at: Date.now() };
  var off = Math.max(0, S.candles.length - 50);
  S.patterns = detectPatterns(S.candles.slice(off), 14).map(function (p) { p.idx = p.idx + off; p.ago = S.candles.length - 1 - p.idx; return p; }).sort(function (a, b) { return b.idx - a.idx; });
  // AI model: weights cached until a candle closes; live prediction refreshed every poll
  S.ai = getAiModel(S.candles, S.ind);
  S.chances = computeChances(S.candles, S.ind, S.scores, S.ai);
  S.tradePlan = buildTradePlan(S.candles, S.ind, S.scores, S.chances, S.ai);
  S.suggestions = makeSuggestions(S.candles, S.ind, S.scores, S.chances, S.tradePlan);
  renderQuote(); renderScores(); renderIndicators(); renderPatterns(); renderLastCandles(); renderLevels();
  renderSimpleView();
  try { if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(true); } catch (e) {}
  S._stockCands = [];
  renderChances();
  renderInvestorChecklist();
  // Auto-fill / refresh the Entry & Exit plan from the unified trade plan
  // unless the user has manually edited the plan fields.
  if (!S._planManual && S.tradePlan && S.tradePlan.main) autoPlan();
  else recalcPlan();
  S.viewEnd = -1; S.hoverIdx = -1;
  drawChart();
  queueAiMemorySync();
}
/* ---------- loading a symbol ---------- */
function setModeUI() {
  $('tabStock').classList.toggle('on', S.mode === 'stock');
  $('tabCrypto').classList.toggle('on', S.mode === 'crypto');
  $('tabMcom').classList.toggle('on', S.mode === 'mcom');
  $('tabStock').setAttribute('aria-pressed', String(S.mode === 'stock'));
  $('tabCrypto').setAttribute('aria-pressed', String(S.mode === 'crypto'));
  $('tabMcom').setAttribute('aria-pressed', String(S.mode === 'mcom'));
  var inp = $('searchInput');
  inp.placeholder = S.mode === 'crypto' ? 'Type a coin name… Bitcoin, Ethereum, Solana'
    : S.mode === 'mcom' ? 'Type a name… Gold, Gold Mini, Silver, Crude Oil Mini'
    : 'Type a name… Nifty, Reliance, Tata Motors, Apple';
  var ckTab = $('subTabChecklist');
  if (ckTab) {
    var isStock = S.mode === 'stock';
    ckTab.hidden = !isStock;
    if (!isStock) {
      var ckPane = $('pane-checklist');
      if (ckPane && !ckPane.hidden) {
        ckPane.hidden = true;
        $$('#subTabs button').forEach(function (b) {
          var on = b.id === 'subTabChecklist' ? false : b.getAttribute('data-pane') === 'patterns';
          b.classList.toggle('on', on);
        });
        var patPane = $('pane-patterns'); if (patPane) patPane.hidden = false;
      }
    } else {
      renderInvestorChecklist();
    }
  }
  renderPopChips();
}
function renderPopChips() {
  var box = $('popChips'); if (!box) return;
  if (S.mode === 'mcom') {
    box.innerHTML = ['GC=F', 'SI=F', 'CL=F', 'NG=F', 'HG=F', 'ZNC=F', 'ALI=F'].map(function (s) {
      return '<button data-sym="' + esc(s) + '">' + esc(mcomName(s)) + '</button>';
    }).join('');
  } else if (S.mode === 'crypto') {
    box.innerHTML = CRYPTO_POPULAR.slice(0, 10).map(function (x) { return '<button data-sym="' + x[0] + '">' + x[0].replace('USDT', '') + '</button>'; }).join('');
  } else {
    var picks = ['^NSEI', '^NSEBANK', '^BSESN', 'NIFTY_FIN_SERVICE.NS', 'NIFTY_MIDCAP_100.NS', 'RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'SBIN.NS', 'AAPL', 'NVDA'];
    box.innerHTML = picks.map(function (s) {
      var lab = INDEX_LABELS[s] || s.replace('.NS', '');
      return '<button data-sym="' + esc(s) + '">' + esc(lab) + '</button>';
    }).join('');
  }
  $$('#popChips button').forEach(function (b) { b.addEventListener('click', function () { loadSymbol(S.mode, b.getAttribute('data-sym')); }); });
}
function showChartMsg(msg) {
  var el = $('chartMsg');
  if (!msg) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false; el.innerHTML = msg;
}
function isTransientLoadError(err) {
  var m = String((err && err.message) || err || '');
  if (/invalid symbol|HTTP 400|HTTP 404|not found|unsupported symbol/i.test(m)) return false;
  return /HTTP (429|5\d\d)|abort|timeout|timed out|network|failed to fetch|all routes failed|all stock data routes|unavailable|not enough candles|load failed/i.test(m);
}
function mcxSessionOpen(nowMs) {
  var ist = new Date(new Date(nowMs || Date.now()).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  var dow = ist.getDay(), mins = ist.getHours() * 60 + ist.getMinutes();
  return dow >= 1 && dow <= 5 && mins >= 540 && mins <= 1410; // 09:00-23:30 IST, holidays excepted
}
/* Is this symbol's market in session right now? true / false / null (unknown
   exchange — caller must not assume closed). Crypto trades 24/7. Holidays
   are excepted everywhere: a holiday tick simply ages into stale honestly. */
function marketSessionOpen(mode, symbol, nowMs) {
  if (mode === 'crypto') return true;
  if (mode === 'mcom') return mcxSessionOpen(nowMs);
  if (mode !== 'stock') return null;
  var sym = String(symbol || '');
  if (/\.(NS|BO)$/i.test(sym) || /^\^(NSEI|NSEBANK|BSESN|CNX100|CNXSC|INDIAVIX)$/.test(sym)) {
    var ist = new Date(new Date(nowMs || Date.now()).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    var d1 = ist.getDay(), m1 = ist.getHours() * 60 + ist.getMinutes();
    return d1 >= 1 && d1 <= 5 && m1 >= 555 && m1 <= 930; // NSE/BSE 09:15-15:30 IST
  }
  if (/^\^(GSPC|IXIC|DJI|RUT|VIX)$/.test(sym) || /^[A-Z]{1,5}([.-][A-Z])?$/.test(sym)) {
    var ny = new Date(new Date(nowMs || Date.now()).toLocaleString('en-US', { timeZone: 'America/New_York' }));
    var d2 = ny.getDay(), m2 = ny.getHours() * 60 + ny.getMinutes();
    return d2 >= 1 && d2 <= 5 && m2 >= 570 && m2 <= 960; // NYSE/Nasdaq 09:30-16:00 ET
  }
  return null;
}
/* Freshness tier for the entry/exit card. The bug this fixes: in an OPEN
   market the card sat in "NO-TRADE — data stale" whenever the exchange tick
   timestamp was >25s old — routine for Yahoo NSE quotes (timestamp lag,
   unchanged price re-polled every second) and low-volume crypto (no trade
   for a minute) — even though the feed itself answered every second.
   Tiers: live (tick <=25s; a future tick from clock skew counts as fresh)
   · delayed (open/unknown session, feed answering, tick >25s old with NO
   age cap, or provider-flagged delayed: WAIT, never TAKE — Yahoo NSE
   timestamps and low-volume crypto last-trade times routinely lag past
   2 minutes while the feed answers every second) · loading (first tick
   not in yet) · closed (session over: MARKET CLOSED, not "data stale")
   · stale (feed itself dead / tick age unknown: NO-TRADE). */
function freshnessBucket(o) {
  var age = o.age == null ? null : Math.max(0, o.age); // clamp clock skew
  var feedAge = o.feedAge == null ? null : Math.max(0, o.feedAge);
  if (age != null && age <= 25) return 'live';
  if (o.sessionOpen === false) return 'closed';
  if (o.loading && (o.loadingAge == null || o.loadingAge <= 20)) return 'loading';
  var feedAlive = feedAge != null && feedAge <= 8;
  if (feedAlive && o.delayedFeed) return 'delayed';
  // age >= 9000 is the unknown-age sentinel, not a real tick age.
  if (feedAlive && age != null && age > 25 && age < 9000) return 'delayed';
  return 'stale';
}
/* Record that the quote feed answered just now (separate from the exchange
   tick timestamp, which can lag). delayed=true when the provider itself
   flags the quote delayed (MCX TradingView) — price is not applied then. */
function markFeedAlive(delayed) {
  S._feedAliveAt = Date.now();
  S._feedDelayed = !!delayed;
}
function feedAgeSec() {
  return S._feedAliveAt ? Math.floor((Date.now() - S._feedAliveAt) / 1000) : null;
}
function currentFreshness(age) {
  return freshnessBucket({
    age: age,
    sessionOpen: marketSessionOpen(S.mode, S.symbol),
    feedAge: feedAgeSec(),
    delayedFeed: !!S._feedDelayed,
    loading: !!S._loading,
    loadingAge: S._loadStartedAt ? Math.floor((Date.now() - S._loadStartedAt) / 1000) : null
  });
}
function loadSymbol(mode, symbol, tf, silent, retryStage, attempt) {
  symbol = normalizeSymbol(mode, symbol);
  var prevKey = S.mode + '|' + S.symbol + '|' + S.tf;
  // close crypto WS stream when switching away from crypto or to another coin
  if (mode !== 'crypto' || (WS.sym && WS.sym !== wsSymbolFor(mode, symbol))) wsDisconnect();
  S.mode = mode; S.symbol = symbol; if (tf) S.tf = normalizeTf(tf) || S.tf;
  var newKey = mode + '|' + symbol + '|' + S.tf;
  if (S._aiMemoryKey !== newKey) {
    // Never apply the previous symbol's server memory to the new one.
    S.aiMemory = null; S._aiMemoryKey = newKey; S._aiMemoryState = null;
    S._aiMemReqKey = null; S._aiMemPromise = null;
    S._aiSyncSig = null; S._aiSyncNextAt = 0;
  }
  if (S._optionsKey !== optionsSymbolFor(mode, symbol)) {
    // Never show the previous index's PCR/max-pain on the new symbol.
    S.optionsEod = null; S._optionsKey = optionsSymbolFor(mode, symbol); S._optionsReqKey = null;
  }
  // Block live quote/tick application while a different symbol/feed is loading so
  // the new symbol's quote can never be painted onto the old symbol's meta/currency.
  S._loading = true;
  S._loadStartedAt = Date.now();
  if (prevKey !== newKey) { S._feedAliveAt = 0; S._feedDelayed = false; } // never inherit previous symbol's feed freshness
  // URL must reflect the switch immediately, not only after a successful
  // load — otherwise share/refresh during (or after a failed) load reopens
  // the previous symbol.
  try { var u0 = new URL(location.href); u0.searchParams.set('symbol', symbol); u0.searchParams.set('type', mode); u0.searchParams.set('tf', S.tf); history.replaceState(null, '', u0.toString()); } catch (e) {}
  if (S._liveRecomputeTimer) { clearTimeout(S._liveRecomputeTimer); S._liveRecomputeTimer = null; }
  try { save('mp_lastView', { mode: mode, symbol: symbol, tf: S.tf });
    var byMode = storage('mp_lastByMode', {}); if (!byMode || typeof byMode !== 'object') byMode = {};
    byMode[mode] = symbol; save('mp_lastByMode', byMode); } catch (e) {}
  setModeUI();
  $$('#tfBar button').forEach(function (b) { var on = b.getAttribute('data-tf') === S.tf; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  $$('[data-quick-tf]').forEach(function (b) { var on2 = b.getAttribute('data-quick-tf') === S.tf; b.classList.toggle('on', on2); b.setAttribute('aria-pressed', String(on2)); });
  $('searchInput').value = symbol;
  hideSuggest();
  if (!silent) {
    // Switching symbol / market / timeframe: clear old-symbol panels right away
    // so stale prices, currency symbols and AI cards never linger during load.
    if (prevKey !== newKey) {
      resetPanels('loading…');
      $('symTitle').textContent = mode === 'crypto' ? symbol.replace(/USDT$/, '') + ' / USDT' : mode === 'mcom' ? mcomName(symbol) : symbol;
      $('symName').textContent = 'Loading…';
    }
    S.newsSentiment = null;
    S._riskManual = false; S._rkCurManual = false; S._planManual = false;
    S._lastEval = Date.now();
    S._lastLiveAnalysis = 0; S._liveAnalysisPrice = null;
    ['plEntry', 'plStop', 'plTarget', 'tmEntry', 'tmStop', 'tmTarget'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
    showChartMsg('⏳ Loading ' + esc(symbol) + ' (' + S.tf.toUpperCase() + ')…');
  }
  if (!S.paused) {
    setLiveBadge(mode === 'mcom' ? (mcxSessionOpen() ? 'MCX · checking…' : 'CLOSED · MCX') : 'CHECKING…'); // never LIVE before a fresh tick
    var liveElReset = $('liveTxt'); if (liveElReset) liveElReset.title = '';
  }
  S._quoteId = (S._quoteId || 0) + 1; // invalidate an in-flight quote from the previous symbol
  S._quoteInFlight = false;
  var loadId = (S._loadId = (S._loadId || 0) + 1);
  return loadCandles(mode, symbol, S.tf).then(function (data) {
    if (loadId !== S._loadId) return;
    S._loading = false;
    if (!data.candles || data.candles.length < 2) throw new Error('Not enough candles returned');
    S.candles = data.candles; S.meta = data.meta;
    S.lastTickAt = data.meta.liveTime || 0; // never inherit previous symbol's fresh tick (crypto->stock weekend)
    markFeedAlive(mode === 'mcom' && !!data.meta.mcxDelayed && mcxSessionOpen());
    if (data.meta.tfFallback && data.meta.tfFallback !== S.tf) {
      S.tf = data.meta.tfFallback;
      $$('#tfBar button').forEach(function (b) { var onF = b.getAttribute('data-tf') === S.tf; b.classList.toggle('on', onF); b.setAttribute('aria-pressed', String(onF)); });
      try { var uf = new URL(location.href); uf.searchParams.set('tf', S.tf); history.replaceState(null, '', uf.toString()); } catch (e) {}
    }
    if (data.meta.tfNotice) toast(data.meta.tfNotice);
    showChartMsg(null);
    try { renderAll(); } catch (re) { console.error('render', re); toast('Data loaded — display refresh issue, tap Refresh if panels look stale.'); }
    // Pull persistent server memory, re-apply context once it arrives, then
    // push newly resolved closed-candle forecasts (deduped by signoff/model).
    refreshOptionsEod();
    refreshAiMemory().then(function (mem) {
      if (loadId !== S._loadId || !S.candles || !S.candles.length) return;
      if (mem && aiMemoryKeyFor(S.mode, S.symbol, S.tf) === newKey) applyAiMemoryToState();
      queueAiMemorySync(300);
    });
    if (!S.paused) {
      if (mode === 'stock') {
        setLiveBadge(marketBadgeText('stock', S.meta.liveTime, S.meta.exchange || 'EXCHANGE', S.symbol));
        var liveEl0 = $('liveTxt');
        if (liveEl0) liveEl0.title = S.meta.priceSource === 'Yahoo live' ? 'Real-time exchange quote via Yahoo Finance' : 'Live quote via ' + (S.meta.priceSource || 'market feed');
      } else if (mode === 'mcom') setLiveBadge(S.meta.mcxLive ? 'LIVE · MCX' : mcxSessionOpen() ? 'DELAYED · MCX' : 'CLOSED · MCX');
      else if (mode === 'crypto') setLiveBadge(S.meta.liveTime && Date.now() - S.meta.liveTime < 5000 ? 'LIVE · CRYPTO' : 'CHECKING…');
    }
    ensureDailyContext();
    S.lastUpdate = Date.now();
    $('updatedAt').textContent = 'Updated ' + fmtIstHms(S.lastUpdate) + ' IST';
    try { var u = new URL(location.href); u.searchParams.set('symbol', symbol); u.searchParams.set('type', mode); u.searchParams.set('tf', S.tf); history.replaceState(null, '', u.toString()); } catch (e) {}
    if (!silent) {
      var q = (S.meta.name || symbol) + (mode === 'crypto' ? ' crypto' : mode === 'mcom' ? ' MCX commodity' : '');
      $('newsList').textContent = 'Loading news…';
      loadNews(q).then(function (items) {
        renderNews(items);
        if (S.scores && S.candles.length) { S.suggestions = makeSuggestions(S.candles, S.ind, S.scores, S.chances, S.tradePlan); renderChances(); }
        try { applyAiMemoryToState(); } catch (e) {}
        if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(true);
      }).catch(function (e) {
        $('newsList').innerHTML = '<span class="muted">News unavailable right now — sources did not answer. </span><button type="button" id="newsRetry">Retry news</button>';
        var rb = $('newsRetry');
        if (rb) rb.onclick = function () { $('newsList').textContent = 'Loading news…'; loadNews(q).then(renderNews).catch(function () { $('newsList').innerHTML = '<span class="muted">Still unavailable — try again in a minute.</span>'; }); };
      });
    }
    startPolling();
  }).catch(function (err) {
    if (loadId !== S._loadId) return;
    // transient failure while refreshing the same symbol: keep the last good chart
    if (silent && S.candles.length && S.symbol === symbol && S.mode === mode) {
      S._loading = false;
      toast('Refresh failed — showing last data for ' + symbol);
      return;
    }
    // renamed ticker (old symbol delisted on the provider) — jump to the current one
    if (mode === 'stock') {
      var renamedTo = RENAMED_TICKERS[symbol] || RENAMED_TICKERS[symbol.replace(/\.(NS|BO)$/, '')];
      if (renamedTo && renamedTo !== symbol) { toast('Trying renamed ticker ' + renamedTo + '…'); loadSymbol('stock', renamedTo, tf, false, retryStage); return; }
    }
    // searched symbol turned out renamed/delisted — try the next search candidate
    if (mode === 'stock' && S._stockCands && S._stockCands.length) {
      var nxt = S._stockCands.shift();
      if (nxt && nxt !== symbol) { toast('Trying ' + nxt + '…'); loadSymbol('stock', nxt, tf, false, retryStage); return; }
    }
    // bare Indian tickers: RELIANCE -> RELIANCE.NS -> RELIANCE.BO
    if (mode === 'stock' && symbol.indexOf('.') < 0 && symbol.charAt(0) !== '^') {
      var stage = retryStage || 0;
      var suffix = stage === 0 ? '.NS' : stage === 1 ? '.BO' : null;
      if (suffix) { toast('Trying ' + symbol + suffix + '…'); loadSymbol('stock', symbol + suffix, tf, false, stage + 1); return; }
    }
    // Refresh/deep-link transient failure (proxy busy, 429, timeout, weekend
    // empty window): symbol exists but first fetch died — auto-retry twice
    // with backoff instead of a dead "Could not load" on page refresh.
    if ((attempt || 0) < 2 && isTransientLoadError(err)) {
      var wait = 1500 * ((attempt || 0) + 1);
      showChartMsg('⏳ Data source busy — retrying ' + esc(symbol) + ' (' + ((attempt || 0) + 2) + '/3)…');
      setTimeout(function () { if (loadId === S._loadId) loadSymbol(mode, symbol, tf, silent, retryStage, (attempt || 0) + 1); }, wait);
      return;
    }
    S._loading = false;
    console.error(err);
    showSymbolNotFound(mode, symbol, err && err.message);
  });
}
function syncLiveQuote() {
  if (S.paused || document.hidden || S._loading || !S.candles.length) return Promise.resolve();
  // A slow quote fetch (>900ms) must not block the next second's sync —
  // allow one parallel attempt; applyLiveTick's monotonic guard drops any
  // older tick that resolves late.
  if (S._quoteInFlight && Date.now() - (S._quoteStartedAt || 0) < 4000) return Promise.resolve(); // hard cap: max ~1 in-flight, no 18-way pileup/429
  var mode = S.mode, sym = S.symbol;
  var qid = (S._quoteId = (S._quoteId || 0) + 1);
  S._quoteStartedAt = Date.now();
  function finishQuote() { if (S._quoteId === qid) S._quoteInFlight = false; }
  // Crypto: WS pushes sub-second ticks; only hit REST fallback if WS silent >2.5s
  if (mode === 'crypto') {
    if (WS.mode === 'crypto' && WS.sym === sym && WS.sock && WS.sock.readyState === 1 && Date.now() - WS.time < 2500) {
      return Promise.resolve();
    }
    S._quoteInFlight = true;
    var restBinance = fetchJSON('https://api.binance.com/api/v3/ticker/24hr?symbol=' + encodeURIComponent(sym), 2000)
      .then(function (j) {
        if (!j || j.lastPrice == null) throw new Error('empty');
        return { price: +j.lastPrice, time: j.closeTime ? +j.closeTime : null, prevClose: j.openPrice != null ? +j.openPrice : null, high: +j.highPrice, low: +j.lowPrice, vol: +j.quoteVolume, source: 'Binance 1s' };
      });
    var restBybit = bybitTicker(sym).then(function (t) {
      if (!t || !t.price) throw new Error('empty');
      return { price: t.price, time: t.time || null, prevClose: t.prevClose, high: t.high, low: t.low, vol: t.vol, source: 'Bybit 1s' };
    });
    return raceFirst([function () { return restBinance; }, function () { return restBybit; }])
      .then(function (q) {
        if (q && S._quoteId === qid && S.mode === mode && S.symbol === sym) { markFeedAlive(false); applyLiveTick(q.price, q.time, q); }
      }).catch(function () {}).then(finishQuote);
  }
  // MCX Commodities: real-time TradingView MCX quote every second
  if (mode === 'mcom') {
    S._quoteInFlight = true;
    return fetchMcomQuote(sym).then(function (tv) {
      if (!(tv && tv.close != null && isFinite(+tv.close) && S._quoteId === qid && S.mode === mode && S.symbol === sym)) return;
      // Never fabricate freshness: delayed TV quote or closed MCX session
      // (weekend/holiday) must not re-stamp Friday close as a live tick.
      if (tv.delayed || !mcxSessionOpen()) { markFeedAlive(!!tv.delayed && mcxSessionOpen()); setLiveBadge(mcxSessionOpen() ? 'DELAYED · MCX' : 'CLOSED · MCX'); return; }
      var prevClose = (tv.change != null && isFinite(+tv.change)) ? (+tv.close / (1 + (+tv.change) / 100)) : null;
      applyLiveTick(+tv.close, null, { source: 'TV MCX 1s', sessionVerified: true, prevClose: prevClose, high: tv.high, low: tv.low });
    }).catch(function () {}).then(finishQuote);
  }
  // Stocks & Indices: sync from Yahoo's live exchange quote first (it carries the
  // current NSE/BSE/NASDAQ tick with an exchange timestamp). Anonymous TradingView
  // scanner quotes are often 15-min delayed (delayed_streaming_900), so only use
  // TradingView as a fallback when Yahoo fails AND the scanner is real-time.
  S._quoteInFlight = true;
  // Multi-source race: Yahoo (exchange timestamp) and TradingView scanner
  // fire together; first VALID fresh quote wins this second. Delayed TV
  // quotes (delayed_streaming_900, common for NSE) are rejected outright so
  // they can never overwrite a fresher tick. NSE's own site API needs
  // cookies and blocks datacenter relays, so it is not a usable free feed.
  var yahooAttempt = function () {
    return yahooQuote(sym).then(function (q) {
      if (!q || q.price == null || !isFinite(q.price) || !q.time) throw new Error('empty/no exchange time');
      return { price: q.price, time: q.time, prevClose: q.prevClose, high: q.high, low: q.low, source: q.source };
    });
  };
  // TradingView scanner quotes carry NO tick timestamp: unknown time = stale,
  // so TV can never win this sync, stamp freshness, or fire alerts/TAKE.
  // Yahoo (real exchange timestamp) is the only live stock tick source here.
  return yahooAttempt().then(function (q) {
    if (S._quoteId !== qid || S.mode !== mode || S.symbol !== sym || !q) return;
    // Feed answered this second even if the exchange tick timestamp/price is
    // unchanged — that is a delayed tick, not a frozen feed.
    markFeedAlive(false);
    if (S.meta && S.meta.price != null && q.price === S.meta.price && q.time <= (S.meta.liveTime || 0)) {
      setLiveBadge(marketBadgeText('stock', S.meta.liveTime, S.meta.exchange || 'EXCHANGE', S.symbol));
      return;
    }
    applyLiveTick(q.price, q.time, q);
  }).catch(function () {}).then(finishQuote);
}

function startPolling() {
  if (S.pollTimer) clearInterval(S.pollTimer);
  /* Live price refreshes EVERY SECOND, always. A stored slower auto-refresh
     setting (5/10/30/60s or Off from an old visit) used to slow the price
     itself, so the screen looked frozen between ticks. Migrate it to 1s. */
  if (+S.settings.refresh !== 1) { S.settings.refresh = 1; try { save('mp_refresh4', 1); } catch (e) {} }
  var secs = 1;
  S._lastHistPoll = Date.now();
  S._lastEval = Date.now();
  S.pollTimer = setInterval(function () {
    if (S.paused || document.hidden) return;
    // 1. Every tick (default 1s): fast non-overlapping exchange quote sync
    syncLiveQuote();
    // 2. Every 10s: forced re-evaluation based on latest live price/data so
    //    suggestions/plan stay fresh even when ticks are sparse (10-15s cadence).
    if (Date.now() - (S._lastEval || 0) >= 10000 && S.candles.length && !S._histInFlight && !S._loading) {
      S._lastEval = Date.now();
      // Nudge a live quote sync (non-overlapping) so evaluation uses fresh price.
      syncLiveQuote();
      try {
        // Anchor forming candle to latest known live price before recomputing.
        if (S.meta && S.meta.price != null) {
          if (S.meta.liveTime) patchLiveEdge(S.candles, S.meta.price, S.meta.liveTime, S.tf);
        }
        S.ind = computeIndicators(S.candles);
        S.ai = getAiModel(S.candles, S.ind);
        S.scores = scoreAll(S.candles, S.ind, S.tf);
        S.chances = computeChances(S.candles, S.ind, S.scores, S.ai);
        S.tradePlan = buildTradePlan(S.candles, S.ind, S.scores, S.chances, S.ai);
        S.suggestions = makeSuggestions(S.candles, S.ind, S.scores, S.chances, S.tradePlan);
        renderScores(); renderChances(); renderSimpleView(); renderIndicators();
        try { if (typeof maybeRenderIntradayCard === 'function') maybeRenderIntradayCard(); } catch (e) {}
        try { if (S.meta && S.meta.price != null) checkPosition(S.meta.price); } catch (e) {}
        if (!S._planManual && typeof autoPlan === 'function') autoPlan();
        else if (typeof recalcPlan === 'function') recalcPlan();
        if (typeof renderLevels === 'function') renderLevels();
        renderQuote();
        drawChart();
      } catch (e) { /* keep UI responsive */ }
    }
    // 3. Every 15s (+ up to 5s grace for a slow fetch) regardless of the quote
    //    interval (never overlapping): full candle history + indicators + AI model
    //    + watchlist refresh. Precise predictions need the full reload, so a
    //    reload is allowed up to 20s total before it is abandoned.
    if (Date.now() - (S._lastHistPoll || 0) >= 15000 && !S._histInFlight && !S._loading) {
      S._histInFlight = true;
      S._lastHistPoll = Date.now();
      var keepEnd = S.viewEnd;
      var mode = S.mode, sym = S.symbol, tf = S.tf;
      var histId = (S._histId = (S._histId || 0) + 1);
      var histTimer = setTimeout(function () {
        if (S._histId === histId) S._histInFlight = false;
      }, 20000);
      Promise.resolve().then(function () { return loadCandles(mode, sym, tf); }).then(function (data) {
        if (S._histId !== histId) return;
        if (S.paused || S.mode !== mode || S.symbol !== sym || S.tf !== tf) return;
        if (!data.candles.length) return;
        S.candles = data.candles; S.meta = data.meta;
        if (data.meta && data.meta.liveTime) S.lastTickAt = Math.max(S.lastTickAt || 0, data.meta.liveTime);
        var wasAtEnd = keepEnd === -1 || keepEnd >= S.candles.length;
        renderAll();
        ensureDailyContext();
        if (!wasAtEnd) { S.viewEnd = keepEnd; drawChart(); }
        S.lastUpdate = Date.now();
        refreshWatchPrices();
      }).catch(function () {}).then(function () {
        clearTimeout(histTimer);
        if (S._histId === histId) S._histInFlight = false;
      });
    }
  }, secs * 1000);
}

/* ---------- search & autocomplete ---------- */
var suggestItems = [], suggestSel = -1;
function hideSuggest() { $('suggestBox').hidden = true; suggestItems = []; suggestSel = -1; var si = $('searchInput'); if (si) si.setAttribute('aria-expanded', 'false'); }
function renderSuggest(items) {
  suggestItems = items; suggestSel = items.length ? 0 : -1;
  var box = $('suggestBox');
  if (!items.length) { hideSuggest(); return; }
  box.innerHTML = items.map(function (it, i) {
    return '<button data-i="' + i + '" role="option" aria-selected="' + (i === 0 ? 'true' : 'false') + '" class="' + (i === 0 ? 'sel' : '') + '"><span><b>' + esc(it.label) + '</b> <small>' + esc(it.sub || '') + '</small></span><small>' + esc(it.right || '') + '</small></button>';
  }).join('');
  box.hidden = false;
  var si2 = $('searchInput'); if (si2) si2.setAttribute('aria-expanded', 'true');
  $$('#suggestBox button').forEach(function (b) {
    b.addEventListener('mousedown', function (ev) { ev.preventDefault(); pickSuggest(+b.getAttribute('data-i')); }); b.addEventListener('click', function () { pickSuggest(+b.getAttribute('data-i')); });
  });
}
function pickSuggest(i) {
  var it = suggestItems[i]; if (!it) return;
  S._stockCands = [];
  loadSymbol(it.mode, it.symbol);
}
function doSearch(raw) {
  var q = (raw || '').trim(); if (!q) return;
  if (S.mode === 'crypto') resolveCryptoAndLoad(q);
  else if (S.mode === 'mcom') resolveMcomAndLoad(q);
  else resolveStockAndLoad(q);
}
function resolveCryptoAndLoad(q) {
  hideSuggest();
  var cleaned = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
  var baseLocal = resolveCoinSymbolBase(q) || (cleaned && cleaned.length <= 8 ? cleaned.replace(/USDT$/, '') : null);
  loadExchangeSymbols().then(function (pool) {
    var directPair = cleaned ? (/USDT$/.test(cleaned) ? cleaned : cleaned + 'USDT') : null;
    var candidates = [];
    if (directPair && (!pool.length || pool.indexOf(directPair) >= 0)) candidates.push(directPair);
    if (baseLocal) { var p = findBinancePair(baseLocal); if (p && candidates.indexOf(p) < 0) candidates.unshift(p); }
    if (candidates.length) { loadSymbol('crypto', candidates[0]); return null; }
    // name not in local index — ask CoinGecko what coin this is, then map to a tradable pair
    toast('Looking up “' + q + '”…');
    return coinGeckoSearchSymbol(q).then(function (sym) {
      if (sym) {
        var p2 = findBinancePair(sym);
        if (p2) { loadSymbol('crypto', p2); return; }
        loadSymbol('crypto', sym + 'USDT'); // try Binance then Bybit fallback inside the loader
        return;
      }
      var bare = cleaned.replace(/USDT$/, '') || q.toUpperCase();
      showSymbolNotFound('crypto', bare + 'USDT', 'HTTP 400: {"code":-1121,"msg":"Invalid symbol."}');
      renderSuggest(cryptoSuggestions(bare).map(function (s) { return { label: s.replace(/USDT$/, '') + ' / USDT', sub: 'Did you mean?', right: s, mode: 'crypto', symbol: s }; }));
      toast(bare + ' not found — did you mean one of these?');
    });
  }).catch(function () { loadSymbol('crypto', (cleaned.replace(/USDT$/, '') || 'BTC') + 'USDT'); });
}
function resolveStockAndLoad(q) {
  hideSuggest();
  var local = resolveStockLocal(q);
  if (local) {
    if (local !== q.toUpperCase()) toast('Found: ' + (INDEX_LABELS[local] ? INDEX_LABELS[local] + ' (' + local + ')' : local));
    loadSymbol('stock', local);
    return;
  }
  toast('Searching for “' + q + '”…');
  yahooSearchSymbol(q).then(function (hit) {
    if (hit) {
      toast('Found: ' + (hit.name || hit.symbol) + ' (' + hit.symbol + ')');
      S._stockCands = (hit.all || []).slice(1); // fallbacks if the top symbol was renamed/delisted (e.g. ZOMATO.NS -> ETERNAL.NS)
      loadSymbol('stock', hit.symbol);
    } else loadSymbol('stock', q.toUpperCase().replace(/\s+/g, ''));
  });
}
function resolveMcomAndLoad(q) {
  hideSuggest();
  var norm = String(q || '').trim().toUpperCase().replace(/\s+/g, ' ');
  if (!norm) return;
  var alias = MCX_ALIASES[norm] || MCX_ALIASES[norm.replace(/\s+/g, '')];
  if (alias) { loadSymbol('mcom', alias); return; }
  var hit = MCX_UNIVERSE.filter(function (x) { return x[0].toUpperCase() === norm || x[1].toUpperCase() === norm; })[0];
  if (hit) { loadSymbol('mcom', hit[0]); return; }
  if (norm.indexOf('=') >= 0 && /^[A-Z0-9.\-^=]+$/.test(norm)) { loadSymbol('mcom', norm); return; } // typed Yahoo futures symbol
  renderSuggest(mcomSuggestItems(norm));
  toast('No exact MCX match for “' + q + '” — pick a suggestion below');
}
function onSearchInput() {
  var q = $('searchInput').value.trim().toUpperCase();
  if (!q) {
    if (S.mode === 'mcom') renderSuggest(mcomSuggestItems(''));
    else hideSuggest();
    return;
  }
  var items = [];
  var cross = S.mode === 'mcom' ? [] : mcxCrossItems(q);
  if (S.mode === 'crypto') {
    var pool = S.exchangeSymbols && S.exchangeSymbols.length ? S.exchangeSymbols : CRYPTO_POPULAR.map(function (x) { return x[0]; });
    var bare = q.replace(/USDT$/, '');
    var baseHit = resolveCoinSymbolBase(q);
    var nativeCount = 0;
    if (baseHit) {
      var pairHit = findBinancePair(baseHit) || baseHit + 'USDT';
      var knownHit = CRYPTO_POPULAR.filter(function (x) { return x[0] === pairHit; })[0];
      items.push({ label: pairHit.replace(/USDT$/, '') + ' / USDT', sub: knownHit ? knownHit[1] : 'Coin', right: pairHit, mode: 'crypto', symbol: pairHit });
      nativeCount++;
    }
    var starts = pool.filter(function (s) { return s.indexOf(bare) === 0 && /USDT$/.test(s); }).slice(0, 5);
    var contains = pool.filter(function (s) { return s.indexOf(bare) > 0 && /USDT$/.test(s) && starts.indexOf(s) < 0; }).slice(0, 3);
    var known = {}; CRYPTO_POPULAR.forEach(function (x) { known[x[0]] = x[1]; });
    starts.concat(contains).forEach(function (s) {
      items.push({ label: s.replace('USDT', '') + ' / USDT', sub: known[s] || '', right: s, mode: 'crypto', symbol: s });
      nativeCount++;
    });
    if (!items.length) {
      if (cross.length) {
        items.push({ label: bare + ' / USDT', sub: 'Search as crypto pair', right: bare + 'USDT', mode: 'crypto', symbol: bare + 'USDT' });
      } else {
        cryptoSuggestions(bare).forEach(function (s) { items.push({ label: s.replace(/USDT$/, '') + ' / USDT', sub: 'Closest match', right: s, mode: 'crypto', symbol: s }); });
        if (!items.length) items.push({ label: bare + ' / USDT', sub: 'Use typed symbol', right: bare + 'USDT', mode: 'crypto', symbol: bare + 'USDT' });
      }
    }
    if (cross.length) items = nativeCount ? items.concat(cross) : cross.concat(items);
  } else if (S.mode === 'mcom') {
    items = mcomSuggestItems(q);
    if (!items.length) items.push({ label: q, sub: 'Use typed Yahoo symbol (e.g. GC=F)', right: '', mode: 'mcom', symbol: q });
  } else {
    STOCK_UNIVERSE.forEach(function (x) {
      if (x[0].toUpperCase().indexOf(q) >= 0 || x[1].toUpperCase().indexOf(q) >= 0) {
        var lab = INDEX_LABELS[x[0]] || x[0];
        items.push({ label: lab, sub: x[1] + (INDEX_LABELS[x[0]] ? ' · ' + x[0] : ''), right: x[2] || '', mode: 'stock', symbol: x[0] });
      }
    });
    if (INDEX_ALIASES[q]) items.unshift({ label: INDEX_LABELS[INDEX_ALIASES[q]] || INDEX_ALIASES[q], sub: 'Index shortcut · ' + INDEX_ALIASES[q], right: 'INDEX', mode: 'stock', symbol: INDEX_ALIASES[q] });
    items = items.slice(0, 8);
    if (cross.length) items = items.concat(cross);
    if (!INDEX_ALIASES[q] && (!items.length || items[0].symbol !== q)) items.push({ label: q, sub: 'Use typed symbol (Yahoo format, e.g. RELIANCE.NS)', right: '', mode: 'stock', symbol: q });
  }
  renderSuggest(items);
}

/* ---------- chart interactions ---------- */
function bindChart() {
  var cv = $('chartCanvas');
  var dragging = false, dragX = 0, dragEnd = -1;
  function idxFromEvent(ev) {
    if (!S._view) return -1;
    var r = cv.getBoundingClientRect();
    var x = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
    var padL = 10, padR = 68, plotW = r.width - padL - padR;
    var step = plotW / Math.max(1, (S._view.end - S._view.start));
    var rel = Math.floor((x - padL) / step);
    var idx = S._view.start + rel;
    return clamp(idx, S._view.start, S._view.end - 1);
  }
  function showReadout(idx) {
    var c = S.candles[idx]; if (!c) return;
    var cur = S.meta.currency || '';
    var chg = c.o ? (c.c - c.o) / c.o * 100 : 0;
    $('ohlcReadout').innerHTML = '<b>' + fmtTime(c.t, S.tf) + '</b> · O ' + fmtPriceInr(c.o, cur) + ' · H ' + fmtPriceInr(c.h, cur) + ' · L ' + fmtPriceInr(c.l, cur) + ' · C <b>' + fmtPriceInr(c.c, cur) + '</b> · <span class="' + (chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(chg, true) + '</span> · Vol ' + fmtNum(c.v);
  }
  cv.addEventListener('pointerdown', function (ev) { dragging = true; dragX = ev.clientX; dragEnd = S.viewEnd === -1 ? S.candles.length : S.viewEnd; cv.setPointerCapture(ev.pointerId); });
  cv.addEventListener('pointermove', function (ev) {
    if (dragging) {
      var r = cv.getBoundingClientRect(), plotW = r.width - 78;
      var step = plotW / Math.max(1, (S._view ? (S._view.end - S._view.start) : 100));
      var delta = Math.round((dragX - ev.clientX) / Math.max(1, step));
      var cnt = S._view ? (S._view.end - S._view.start) : 100;
      S.viewEnd = clamp(dragEnd + delta, cnt, S.candles.length);
      if (S.viewEnd >= S.candles.length) S.viewEnd = -1;
      drawChart();
    }
    var idx = idxFromEvent(ev);
    if (idx >= 0) { S.hoverIdx = idx; showReadout(idx); drawChart(); }
  });
  function endDrag() { dragging = false; }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('pointerleave', function () { S.hoverIdx = -1; drawChart(); });
  cv.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    var cur = S.viewCount === 0 ? S.candles.length : (S.viewCount === -1 ? (S._view ? S._view.end - S._view.start : S.candles.length) : S.viewCount);
    cur = Math.round(cur * (ev.deltaY > 0 ? 1.2 : 0.83));
    S.viewCount = clamp(cur, 20, Math.max(20, S.candles.length));
    $$('#viewSeg button').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-view') === S.viewCount); });
    drawChart();
  }, { passive: false });
}
/* ---------- watchlist & portfolio ---------- */
var watchPrices = {}, watchTimer = null;
function saveWatch() { save('mp_watch2', S.watch); }
function renderWatch() {
  var body = $('watchBody');
  if (!S.watch.length) { body.innerHTML = '<tr><td colspan="5" class="muted">No symbols yet — click “+ Watch” above.</td></tr>'; $('pfSummary').textContent = 'Star a symbol to track it here. Add qty + buy price to see live P&L (saved in your browser).'; return; }
  var totRows = [], hasPnl = false;
  body.innerHTML = S.watch.map(function (w, i) {
    var p = watchPrices[w.mode + '|' + w.symbol], cur = w.mode === 'crypto' ? '$' : (w.mode === 'mcom' && MCX_CONVERSION[w.symbol]) || /\.(NS|BO)$/i.test(w.symbol) ? '₹' : '$';
    var pnlHtml = '<span class="muted">—</span>';
    if (p && p.price != null && w.qty > 0 && w.buyPrice > 0) {
      var pnl = (p.price - w.buyPrice) * w.qty, pct = (p.price - w.buyPrice) / w.buyPrice * 100;
      totRows.push({ cur: cur, cost: w.buyPrice * w.qty, val: p.price * w.qty }); hasPnl = true;
      pnlHtml = '<span class="' + (pnl >= 0 ? 'up' : 'dn') + '">' + (pnl >= 0 ? '+' : '') + fmtNum(pnl) + ' (' + fmtPct(pct, true) + ')</span>';
    }
    var chgHtml = p && p.chg != null ? '<span class="' + (p.chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(p.chg, true) + '</span>' : '…';
    return '<tr data-i="' + i + '" tabindex="0" role="button" aria-label="Open ' + esc(w.symbol) + '"><td><b>' + esc(w.symbol.replace(/USDT$/, '')) + '</b></td><td>' + (p ? fmtPriceInr(p.price, cur) : '…') + '</td><td>' + chgHtml + '</td><td>' + pnlHtml + '</td><td><button class="rm" data-rm="' + i + '" title="Remove" aria-label="Remove ' + esc(w.symbol) + ' from watchlist">✕</button></td></tr>';
  }).join('');
  $$('#watchBody tr').forEach(function (tr) {
    tr.addEventListener('click', function (ev) {
      if (ev.target.getAttribute('data-rm') != null) return;
      var w = S.watch[+tr.getAttribute('data-i')]; if (w) loadSymbol(w.mode, w.symbol);
    });
    tr.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault(); var w = S.watch[+tr.getAttribute('data-i')]; if (w) loadSymbol(w.mode, w.symbol);
    });
  });
  $$('#watchBody [data-rm]').forEach(function (b) {
    b.addEventListener('click', function () { S.watch.splice(+b.getAttribute('data-rm'), 1); saveWatch(); renderWatch(); });
  });
  if (hasPnl) { var tots = currencyTotals(totRows);
    $('pfSummary').innerHTML = Object.keys(tots).sort().map(function (cur) { var t = tots[cur];
      return cur + ' invested ' + fmtNum(t.cost) + ' · now ' + fmtNum(t.val) + ' · <span class="' + (t.pnl >= 0 ? 'up' : 'dn') + '"><b>' + (t.pnl >= 0 ? '+' : '') + fmtNum(t.pnl) + ' (' + fmtPct(t.cost ? t.pnl / t.cost * 100 : 0, true) + ')</b></span>';
    }).join('<br>') + ' <span class="muted">(totals kept separate by currency)</span>'; }
}
function refreshWatchPrices() {
  if (watchTimer && Date.now() - watchTimer < 20000) return;
  watchTimer = Date.now();
  if (!S.watch.length) return;
  var jobs = [];
  // Per-symbol crypto jobs with Bybit fallback: one delisted pair in a
  // Binance batch request used to freeze the whole crypto watchlist.
  S.watch.filter(function (w) { return w.mode === 'crypto'; }).forEach(function (w) {
    jobs.push(fetchJSON('https://api.binance.com/api/v3/ticker/24hr?symbol=' + encodeURIComponent(w.symbol), 4000)
      .then(function (t) {
        if (!t || t.lastPrice == null) throw new Error('empty');
        watchPrices['crypto|' + w.symbol] = { price: +t.lastPrice, chg: +t.priceChangePercent };
      })
      .catch(function () {
        return bybitTicker(w.symbol, 4000).then(function (t) {
          if (t && t.price) watchPrices['crypto|' + w.symbol] = { price: t.price,
            chg: t.prevClose ? (t.price - t.prevClose) / t.prevClose * 100 : null };
        });
      }).catch(function () {}));
  });
  S.watch.filter(function (w) { return w.mode === 'stock' || w.mode === 'mcom'; }).forEach(function (w) {
    if (w.mode === 'mcom') {
      // MCX watch rows quote straight from TradingView (same source as the chart header)
      jobs.push(fetchMcomQuote(w.symbol).then(function (tv) {
        if (tv && tv.close != null) {
          watchPrices[w.mode + '|' + w.symbol] = { price: tv.close, chg: tv.change != null && isFinite(tv.change) ? tv.change : null };
          return;
        }
        return stockData(w.symbol, '1d').then(function (d) {
          var c = last(d.candles), prevC = d.candles.length > 1 ? d.candles[d.candles.length - 2].c : null;
          var raw = d.meta.price != null ? d.meta.price : (c && c.c);
          watchPrices[w.mode + '|' + w.symbol] = { price: mcomInr(w.symbol, raw), chg: prevC && c ? (c.c - prevC) / prevC * 100 : null };
        });
      }).catch(function () {}));
      return;
    }
    jobs.push(stockData(w.symbol, '1d').then(function (d) {
      var c = last(d.candles);
      var px = d.meta.price != null ? d.meta.price : (c && c.c);
      var pc = d.meta.prevClose != null ? d.meta.prevClose : (d.candles.length > 1 ? d.candles[d.candles.length - 2].c : null);
      watchPrices[w.mode + '|' + w.symbol] = { price: px, chg: pc && px ? (px - pc) / pc * 100 : null };
    }).catch(function () {}));
  });
  Promise.all(jobs).then(renderWatch);
}

/* ---------- alerts ---------- */
function saveAlerts() { save('mp_alerts2', S.alerts); }
function renderAlerts() {
  var mine = S.alerts.map(function (a, i) { return { a: a, i: i }; })
    .filter(function (x) { return x.a.mode === S.mode && x.a.symbol === S.symbol; });
  var others = S.alerts.length - mine.length;
  var notif = ('Notification' in window) ? Notification.permission : 'unsupported';
  var notifTxt = notif === 'granted' ? 'Browser notifications ON.'
    : notif === 'denied' ? 'Browser notifications BLOCKED — on-screen banner + sound still work while this tab is open.'
    : 'Alerts show on screen with sound while this tab is open; closed-tab alerts are not possible.';
  $('alList').innerHTML = (mine.length ? mine.map(function (x) {
    return '🔔 ' + esc(x.a.symbol) + ' ' + esc(x.a.side) + ' <b>' + fmtPriceInr(x.a.price, S.meta.currency || '') + '</b> ' +
      '<button class="ghost" data-del-alert="' + x.i + '" aria-label="Delete alert ' + esc(x.a.symbol) + ' ' + esc(x.a.side) + ' ' + x.a.price + '">Delete</button>';
  }).join('<br>') + '<br><button class="ghost" id="alClear" style="margin-top:6px">Clear alerts for this symbol</button>'
    : 'No alerts for this symbol yet.') +
    (others > 0 ? '<div class="muted small" style="margin-top:6px">+ ' + others + ' alert(s) on other symbols.</div>' : '') +
    '<div class="muted small" style="margin-top:6px">' + notifTxt + '</div>';
  $$('#alList [data-del-alert]').forEach(function (btn) {
    btn.addEventListener('click', function () { S.alerts.splice(+btn.getAttribute('data-del-alert'), 1); saveAlerts(); renderAlerts(); toast('Alert deleted'); });
  });
  var b = $('alClear');
  if (b) b.addEventListener('click', function () { S.alerts = S.alerts.filter(function (a) { return !(a.mode === S.mode && a.symbol === S.symbol); }); saveAlerts(); renderAlerts(); toast('Alerts cleared'); });
}
/* One alert per mode+symbol+side+price across every add path
   (main card, levels bell, manual form) — duplicates double-fired. */
function addPriceAlert(mode, symbol, side, price) {
  var dup = S.alerts.some(function (a) { return a.mode === mode && a.symbol === symbol && a.side === side && Math.abs(a.price - price) < 1e-6; });
  if (dup) return false;
  S.alerts.push({ mode: mode, symbol: symbol, side: side, price: price });
  saveAlerts(); renderAlerts();
  return true;
}
function checkAlerts(price, mode, symbol, currency, fresh) {
  if (price == null) return;
  // Stale/closed-market price must not fire AND delete a price alert.
  // fresh=true: watcher quote already freshness-checked at fetch time, so an
  // old on-screen S.lastTickAt must not block it.
  if (!fresh && (!mode || mode === S.mode) && (!symbol || symbol === S.symbol) && S.mode !== 'crypto' && (!S.lastTickAt || Date.now() - S.lastTickAt > 15 * 60 * 1000)) return;
  mode = mode || S.mode; symbol = symbol || S.symbol;
  var fired = [];
  S.alerts = S.alerts.filter(function (a) {
    if (a.mode !== mode || a.symbol !== symbol) return true;
    var hit = (a.side === 'above' && price >= a.price) || (a.side === 'below' && price <= a.price);
    if (hit) { fired.push(a); return false; }
    return true;
  });
  if (fired.length) {
    saveAlerts(); renderAlerts();
    var cur = currency != null ? currency : ((S.meta && S.meta.currency) || '');
    var msg = '🔔 ' + symbol + ' hit ' + fmtPrice(price, cur) + inrText(price, cur) + ' (' + fired[0].side + ' alert)';
    toast(msg);
    if (typeof beep === 'function') beep(true);
    if (navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) {} }
    if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('MarketPulse Pro', { body: msg, requireInteraction: true }); } catch (e) {} }
  }
}

/* ---------- compare ---------- */
var CMP_COLORS = ['#22d3ee', '#f59e0b', '#e879f9', '#16c784'];
function renderCompare() {
  var series = [], rows = [];
  S.compare.forEach(function (c, i) {
    if (!c.candles || !c.candles.length) return;
    var base = c.candles[0].c;
    series.push({ data: c.candles.map(function (x) { return x.c / base * 100; }), color: CMP_COLORS[i % CMP_COLORS.length] });
    var lastC = c.candles[c.candles.length - 1].c;
    rows.push({ sym: c.symbol, meta: c.meta, color: CMP_COLORS[i % CMP_COLORS.length], chg: base ? (lastC - base) / base * 100 : 0, price: lastC });
  });
  $('cmpList').innerHTML = S.compare.map(function (c, i) {
    return '<button data-rm="' + i + '">' + esc(c.symbol) + ' <span class="x">✕</span></button>';
  }).join('') || '<span class="muted small">Add up to 3 more symbols (besides the main chart) to compare normalized % moves.</span>';
  $$('#cmpList [data-rm]').forEach(function (b) { b.addEventListener('click', function () { S.compare.splice(+b.getAttribute('data-rm'), 1); renderCompare(); }); });
  if (series.length) {
    drawMultiLine($('cmpCanvas'), series, { fmt: function (v) { return v.toFixed(1); } });
    $('cmpTable').innerHTML = '<table class="tbl"><thead><tr><th>Symbol</th><th>Price</th><th>Change over window</th><th></th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><td><span style="color:' + r.color + '">●</span> <b>' + esc(r.sym) + '</b></td><td>' + fmtPriceInr(r.price, r.meta.currency || '') + '</td><td class="' + (r.chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(r.chg, true) + '</td><td>' + badgeHTML(r.score || 0) + '</td></tr>'; }).join('') + '</tbody></table>';
  } else { $('cmpTable').innerHTML = ''; }
}

/* ---------- market board & tape ---------- */
function renderCryptoBoard(mode) {
  if (!S.allTickers) return;
  var rows = S.allTickers.filter(function (t) { return /USDT$/.test(t.symbol) && +t.quoteVolume > 5000000; });
  var sorted;
  if (mode === 'gainers') sorted = rows.slice().sort(function (a, b) { return +b.priceChangePercent - +a.priceChangePercent; }).slice(0, 12);
  else if (mode === 'losers') sorted = rows.slice().sort(function (a, b) { return +a.priceChangePercent - +b.priceChangePercent; }).slice(0, 12);
  else sorted = rows.slice().sort(function (a, b) { return +b.quoteVolume - +a.quoteVolume; }).slice(0, 12);
  $('boardTitle').textContent = (mode === 'gainers' ? 'Crypto — Top Gainers (24h)' : mode === 'losers' ? 'Crypto — Top Losers (24h)' : 'Crypto — Highest Volume (24h)') +
    (S._allTickersAt ? ' · snapshot ' + fmtIstHms(S._allTickersAt) + ' IST' : '');
  $('boardBody').innerHTML = sorted.map(function (t, i) {
    var chg = +t.priceChangePercent;
    return '<tr data-sym="' + esc(t.symbol) + '" data-mode="crypto"><td>' + (i + 1) + '</td><td><b>' + esc(t.symbol.replace('USDT', '')) + '</b> <small class="muted">/USDT</small></td><td>' + fmtPriceInr(+t.lastPrice, '$') + '</td><td class="' + (chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(chg, true) + '</td><td>' + fmtNum(+t.quoteVolume) + '</td><td>' + badgeHTML(chg > 5 ? 70 : chg > 0 ? 40 : chg < -5 ? -70 : chg < 0 ? -40 : 0) + '</td></tr>';
  }).join('');
  bindBoardRows();
}
function renderStockBoard() {
  $('boardTitle').textContent = 'Stocks & Indices — snapshot';
  $('boardBody').innerHTML = '<tr><td colspan="6" class="muted">Loading stocks…</td></tr>';
  var jobs = BOARD_STOCKS.map(function (sym) {
    return stockData(sym, '1d').then(function (d) {
      var closes = d.candles.slice(-30).map(function (c) { return c.c; });
      var c = last(d.candles);
      var px = d.meta.price != null ? d.meta.price : (c && c.c);
      var pc = d.meta.prevClose != null ? d.meta.prevClose : (d.candles.length > 1 ? d.candles[d.candles.length - 2].c : null);
      return { sym: sym, name: d.meta.name, price: px, cur: d.meta.currency, chg: pc && px ? (px - pc) / pc * 100 : 0, closes: closes, vol: c && c.v };
    }).catch(function () { return null; });
  });
  Promise.all(jobs).then(function (res) {
    var ok = res.filter(Boolean);
    $('boardBody').innerHTML = ok.map(function (r, i) {
      return '<tr data-sym="' + esc(r.sym) + '" data-mode="stock"><td>' + (i + 1) + '</td><td><b>' + esc(r.sym) + '</b> <small class="muted">' + esc(r.name || '') + '</small> ' + sparkSVG(r.closes, r.chg >= 0) + '</td><td>' + fmtPriceInr(r.price, r.cur || '') + '</td><td class="' + (r.chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(r.chg, true) + '</td><td>' + fmtNum(r.vol) + '</td><td>' + badgeHTML(r.chg > 2 ? 70 : r.chg > 0 ? 40 : r.chg < -2 ? -70 : r.chg < 0 ? -40 : 0) + '</td></tr>';
    }).join('') || '<tr><td colspan="6" class="muted">Stock board unavailable right now (proxy busy). Switch to a crypto board or retry in a minute.</td></tr>';
    bindBoardRows();
  });
}
function bindBoardRows() {
  $$('#boardBody tr[data-sym]').forEach(function (tr) {
    tr.addEventListener('click', function () {
      loadSymbol(tr.getAttribute('data-mode'), tr.getAttribute('data-sym'));
      document.querySelector('.chartpanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

/* ---------- top picks: chart + sentiment ranked shortlist ---------- */
var PICKS_UNIVERSE = {
  stocks: ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'ICICIBANK.NS', 'SBIN.NS', 'BHARTIARTL.NS', 'ITC.NS', 'LT.NS', 'AXISBANK.NS', 'TECHM.NS', 'SUNPHARMA.NS', 'KOTAKBANK.NS', 'TRENT.NS'],
  crypto: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'TRXUSDT', 'NEARUSDT', 'GRTUSDT']
};
var picksState = { mode: 'stocks', busy: false, results: [], saved: {}, scanned: {} };

function pickOf(mode, symbol) {
  return loadCandles(mode, symbol, '1d', { background: true }).then(function (d) {
    if (!d || !d.candles || d.candles.length < 60) throw new Error('Not enough candles');
    var ind = computeIndicators(d.candles);
    var sc = scoreAll(d.candles, ind, '1d');
    var c = last(d.candles), p = prev(d.candles, 1);
    var s50 = last(ind.sma50), s200 = last(ind.sma200);
    return {
      mode: mode, symbol: symbol,
      name: (d.meta && d.meta.name) || symbol,
      price: d.meta && d.meta.price != null ? d.meta.price : c.c,
      cur: (d.meta && d.meta.currency) || '',
      chg: d.meta && d.meta.prevClose ? (d.meta.price - d.meta.prevClose) / d.meta.prevClose * 100 : (p && p.c ? (c.c - p.c) / p.c * 100 : null),
      score: sc.overall,
      rsi: last(ind.rsi),
      trend: s200 != null ? (c.c > s200 ? 'up' : 'down') : s50 != null ? (c.c > s50 ? 'up' : 'down') : 'flat'
    };
  });
}

function renderPicksSentiment(list) {
  var box = $('picksSentiment');
  if (!box) return;
  if (!list.length) { box.innerHTML = ''; return; }
  var bull = list.filter(function (r) { return r.score > 10; }).length;
  var bear = list.filter(function (r) { return r.score < -10; }).length;
  var avg = Math.round(list.reduce(function (s, r) { return s + r.score; }, 0) / list.length);
  var pct = Math.round(bull / list.length * 100);
  var fg = picksState.mode === 'crypto' && S.fearGreed ? ' · Fear &amp; Greed ' + S.fearGreed.value + ' (' + esc(S.fearGreed.label) + ')' : '';
  box.innerHTML = '<div class="pickssent-top"><b>Market breadth</b><span class="' + (pct >= 50 ? 'up' : 'dn') + '">' + pct + '% bullish</span><span class="muted">avg score ' + (avg > 0 ? '+' : '') + avg + ' · ' + bull + ' up / ' + bear + ' down' + fg + '</span></div>' +
    '<div class="breadthbar"><i style="width:' + pct + '%"></i></div>';
}

function renderPicks() {
  var body = $('picksBody');
  if (!body) return;
  var list = picksState.results;
  renderPicksSentiment(list);
  if (!list.length) { body.innerHTML = '<span class="muted small">No picks loaded yet. Scan the market to rank setups.</span>'; return; }
  body.innerHTML = list.map(function (r, i) {
    return '<button type="button" class="pickrow" data-sym="' + esc(r.symbol) + '" data-mode="' + r.mode + '">' +
      '<span class="pickrank">' + (i + 1) + '</span>' +
      '<span class="pickname"><b>' + esc(r.symbol.replace(/USDT$/, '')) + '</b><small>' + esc(r.name) + '</small></span>' +
      '<span class="pickprice">' + fmtPriceInr(r.price, r.cur) + '</span>' +
      '<span class="pickchg ' + (r.chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(r.chg, true) + '</span>' +
      '<span class="pickrsi">RSI ' + (r.rsi != null ? r.rsi.toFixed(0) : '—') + '</span>' +
      badgeHTML(r.score) +
      '</button>';
  }).join('');
  $$('#picksBody .pickrow').forEach(function (row) {
    row.addEventListener('click', function () {
      loadSymbol(row.getAttribute('data-mode'), row.getAttribute('data-sym'));
      document.querySelector('.chartpanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function scanPicks() {
  if (picksState.busy) return;
  picksState.busy = true;
  picksState.results = [];
  var modePlural = picksState.mode;
  var mode = modePlural === 'stocks' ? 'stock' : 'crypto';
  var universe = PICKS_UNIVERSE[modePlural] || [];
  var progress = $('picksProgress'), btn = $('picksScan');
  if (btn) btn.disabled = true;
  if (progress) progress.textContent = 'Scanning 0/' + universe.length + '…';
  var body = $('picksBody');
  if (body) body.innerHTML = '<span class="muted small">Loading charts… this can take a few seconds.</span>';
  renderPicksSentiment([]);
  var queue = universe.slice(), done = 0, results = [];
  function worker() {
    if (!queue.length) return Promise.resolve();
    var sym = queue.shift();
    return pickOf(mode, sym).then(function (r) { results.push(r); }).catch(function () {}).then(function () {
      done++;
      if (progress) progress.textContent = 'Scanning ' + done + '/' + universe.length + '…';
      if (done % 3 === 0) { picksState.results = results.slice().sort(function (a, b) { return b.score - a.score; }); renderPicks(); }
      return worker();
    });
  }
  Promise.all([worker(), worker(), worker()]).then(function () {
    picksState.results = results.sort(function (a, b) { return b.score - a.score; });
    picksState.busy = false;
    picksState.scanned[modePlural] = true;
    picksState.saved[modePlural] = picksState.results.slice();
    if (btn) btn.disabled = false;
    if (progress) progress.textContent = results.length + ' of ' + universe.length + ' loaded';
    renderPicks();
    if (results.length) toast('Top setup: ' + results[0].symbol.replace(/USDT$/, '') + ' · score ' + results[0].score);
    else toast('Could not load market data. Try again in a minute.');
  });
}

function openPicks() {
  var seg = $('picksSeg');
  if (seg && !seg.dataset.bound) {
    seg.dataset.bound = '1';
    $$('#picksSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (picksState.busy) return;
        picksState.mode = b.getAttribute('data-picks');
        $$('#picksSeg button').forEach(function (x) { x.classList.toggle('on', x === b); });
        picksState.results = picksState.saved[picksState.mode] || [];
        renderPicks();
        if ($('picksProgress')) $('picksProgress').textContent = picksState.scanned[picksState.mode] ? picksState.results.length + ' saved picks' : 'Tap Scan market for ' + picksState.mode;
      });
    });
    $('picksScan').addEventListener('click', scanPicks);
  }
  if (!picksState.scanned[picksState.mode] && !picksState.busy) scanPicks();
}
function loadBoard(mode) {
  S.boardMode = mode;
  $$('#boardSeg button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-board') === mode); });
  if (mode === 'stocks') { renderStockBoard(); return; }
  if (S.allTickers && Date.now() - (S._allTickersAt || 0) < 60000) { renderCryptoBoard(mode); return; }
  if (!S.allTickers) $('boardBody').innerHTML = '<tr><td colspan="6" class="muted">Loading market board…</td></tr>';
  binanceAllTickers().then(function (t) { S.allTickers = t; S._allTickersAt = Date.now(); renderCryptoBoard(mode); buildTape(); }).catch(function () {
    $('boardBody').innerHTML = '<tr><td colspan="6" class="muted">Could not load crypto board. Check connection and retry.</td></tr>';
  });
}
var TAPE_WANTED = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'LINKUSDT', 'AVAXUSDT', 'NEARUSDT'];
var _tapeAt = 0;
function refreshTape() {
  // Tape previously re-rendered the SAME allTickers snapshot every 60s, so
  // prices lagged forever. Fetch just the tape symbols, throttled to 15s.
  if (S.paused || document.hidden || Date.now() - _tapeAt < 15000) return;
  _tapeAt = Date.now();
  var applyTape = function (arr) {
    if (!arr || !arr.length) return;
    if (!S.allTickers) { S.allTickers = arr; S._allTickersAt = Date.now(); }
    else { var m = {}; arr.forEach(function (t) { m[t.symbol] = t; }); S.allTickers = S.allTickers.map(function (t) { return m[t.symbol] || t; }); }
    buildTape();
  };
  fetchJSON('https://api.binance.com/api/v3/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(TAPE_WANTED)), 4000)
    .then(function (arr) { if (!arr || !arr.length) throw new Error('empty'); applyTape(arr); })
    .catch(function () {
      // Binance blocked/delisted pair: Bybit fallback for the tape symbols.
      return bybitAllTickers().then(function (all) {
        applyTape(all.filter(function (t) { return TAPE_WANTED.indexOf(t.symbol) >= 0; }));
      }).catch(function () {});
    });
}
function buildTape() {
  if (!S.allTickers) return;
  var wanted = TAPE_WANTED;
  var map = {}; S.allTickers.forEach(function (t) { map[t.symbol] = t; });
  var html = wanted.filter(function (s) { return map[s]; }).map(function (s) {
    var t = map[s], chg = +t.priceChangePercent;
    return '<span class="sym">' + s.replace('USDT', '') + '</span><b>' + fmtPriceInr(+t.lastPrice, '$') + '</b><span class="' + (chg >= 0 ? 'up' : 'dn') + '">' + fmtPct(chg, true) + '</span>';
  }).join('<span style="margin:0 10px;opacity:.4">◆</span>');
  $('tapeTrack').innerHTML = html + '<span style="margin:0 10px;opacity:.4">◆</span>' + html;
}
/* ---------- clocks, fear & greed, settings ---------- */

/* ---------- intraday entry/exit decision card ----------
   One human-readable state: NO-TRADE / WAIT / GET READY / TRIGGERED / EXIT,
   built from the unified trade plan + VWAP + CPR + candle confirmation +
   data freshness. Educational only; never a guaranteed call. */
/* Multi-timeframe confluence: higher-TF trend (cached 60s) nudges odds by
   at most 3pp — agreement strengthens, disagreement weakens. Honest cap. */
function higherTf(tf) { return { '1m': '15m', '5m': '15m', '15m': '1h', '1h': '1d', '4h': '1d', '1d': '1w' }[tf] || null; }
function refreshMtf() {
  var htf = higherTf(S.tf);
  if (!htf || S._loading || !S.symbol) return;
  var key = S.mode + '|' + S.symbol + '|' + htf;
  if (S._mtfKey === key && Date.now() - (S._mtfAt || 0) < 60000) return;
  S._mtfKey = key; S._mtfAt = Date.now();
  loadCandles(S.mode, S.symbol, htf, { background: true }).then(function (d) {
    if (!d || !d.candles || d.candles.length < 55 || S._mtfKey !== key) return;
    var hClosed = lastClosedIdx(d.candles, htf);
    var closes = d.candles.slice(0, hClosed + 1).map(function (c) { return c.c; });
    if (closes.length < 55) return;
    var sma = function (n) { var a = closes.slice(-n); return a.reduce(function (x, y) { return x + y; }, 0) / a.length; };
    var px = closes[closes.length - 1], s20 = sma(20), s50 = sma(50);
    S.mtf = { tf: htf, dir: px > s20 && s20 > s50 ? 1 : px < s20 && s20 < s50 ? -1 : 0, key: S.mode + '|' + S.symbol };
  }).catch(function () {});
}
/* Local self-learning: every resolved next-candle prediction is scored in
   this browser; if recent accuracy is below coin-flip, odds shrink to 50. */
function localAcc() {
  var all = storage('mp_local_acc', {});
  return all[S.mode + '|' + S.symbol + '|' + S.tf] || { n: 0, hits: 0 };
}
function learnCursorKey() { return S.mode + '|' + S.symbol + '|' + S.tf; }
/* Catch-up learning: candles that closed while this page was shut are scored
   on the next open from the walk-forward out-of-sample predictions over the
   loaded history, so closing the link does not lose learning. A per-symbol
   cursor in localStorage prevents double counting. */
function catchUpLearning() {
  if (!S.ai || !S.ai.valPred || !S.candles || S.candles.length < 90) return 0;
  var key = learnCursorKey();
  var cursors = storage('mp_learn_cursor', {});
  var cursor = cursors[key] || 0;
  var records = collectResolvedAiRecords(S.ai, 1000).filter(function (r) { return r.t > cursor; });
  if (!records.length) return 0;
  var all = storage('mp_local_acc', {});
  var rec = all[key] || { n: 0, hits: 0 };
  var calib = storage('mp_calib2', {});
  records.forEach(function (r) {
    var pPct = r.p * 100, hit = (pPct >= 50) === (r.y === 1);
    rec.n++; if (hit) rec.hits++;
    var bk = Math.floor(pPct / 10) * 10;
    var crec = calib[bk] || { n: 0, up: 0 };
    crec.n++; if (r.y === 1) crec.up++; // actual UP rate in this odds bucket
    calib[bk] = crec;
  });
  if (rec.n > 300) { rec.hits = Math.round(rec.hits * 300 / rec.n); rec.n = 300; }
  all[key] = rec; save('mp_local_acc', all); save('mp_calib2', calib);
  cursors[key] = records[records.length - 1].t; save('mp_learn_cursor', cursors);
  return records.length;
}
function recordLocalPred() {
  if (!S.chances || !S.chances.ai || !S.candles.length) return;
  var closedIdx = lastClosedIdx(S.candles, S.tf);
  if (closedIdx < 0) return;
  var cur = S.candles[closedIdx]; // prediction baseline = last closed close, never a live tick price
  var key = learnCursorKey();
  // Pending prediction is persisted, so it still resolves after the page was
  // closed and reopened many candles later (matched by candle timestamp).
  var pend = S._pendPred || storage('mp_pend_pred', null);
  if (pend && pend.key === key && cur.t > pend.t) {
    var idx = -1;
    for (var i = S.candles.length - 1; i >= 0; i--) { if (S.candles[i].t === pend.t) { idx = i; break; } if (S.candles[i].t < pend.t) break; }
    var cursors = storage('mp_learn_cursor', {});
    if (idx >= 0 && idx + 1 <= closedIdx && (cursors[key] || 0) < pend.t) {
      var nx = S.candles[idx + 1]; // outcome candle must be closed too
      if (nx.c !== pend.price) {
        var up = nx.c > pend.price, hit = (pend.p >= 50) === up;
        var all = storage('mp_local_acc', {});
        var rec = all[key] || { n: 0, hits: 0 };
        rec.n++; if (hit) rec.hits++;
        if (rec.n > 300) { rec.hits = Math.round(rec.hits * 300 / rec.n); rec.n = 300; }
        all[key] = rec; save('mp_local_acc', all);
        if (pend.src === 'live-forward') { // separate live-forward score, never mixed into replay
          var lf = storage('mp_local_acc_live', {}); var lrec = lf[key] || { n: 0, hits: 0 };
          lrec.n++; if (hit) lrec.hits++; lf[key] = lrec; save('mp_local_acc_live', lf);
        }
        var calib = storage('mp_calib2', {});
        var bk = Math.floor(pend.p / 10) * 10;
        var crec = calib[bk] || { n: 0, up: 0 };
        crec.n++; if (up) crec.up++;
        calib[bk] = crec; save('mp_calib2', calib);
      }
      cursors[key] = pend.t; save('mp_learn_cursor', cursors);
    }
    S._pendPred = null; save('mp_pend_pred', null);
  }
  if (!S._pendPred) {
    var curs2 = storage('mp_learn_cursor', {});
    if ((curs2[key] || 0) < cur.t) {
      S._pendPred = { key: key, t: cur.t, p: S.chances.ai.p1, price: cur.c, src: 'live-forward', issuedAt: Date.now() };
      save('mp_pend_pred', S._pendPred);
    }
  }
  // Backfill every candle missed while closed (once per symbol/timeframe load).
  var ck = key + '|' + cur.t;
  if (S._catchUpKey !== ck) {
    S._catchUpKey = ck;
    var learned = 0;
    try { learned = catchUpLearning(); } catch (e) {}
    if (learned >= 3 && typeof toast === 'function') toast('🧠 Catch-up learning: ' + learned + ' candle' + (learned === 1 ? '' : 's') + ' that closed while you were away have been learned.');
  }
}
/* ---- Entry tracking + profit protection: profit must not turn into a loss
   while waiting. With the screen open, alerts show a big banner + sound +
   browser notification. Each alert fires once, then re-arms on recovery. ---- */
function getPosition() {
  var pos = storage('mp_position', null);
  if (!pos || !pos.symbol || !isFinite(+pos.entry) || !isFinite(+pos.stop) || (pos.dir !== 1 && pos.dir !== -1)) return null;
  if (pos.symbol === '^NIFTYBANK') { pos.symbol = '^NSEBANK'; save('mp_position', pos); } // Yahoo symbol migration
  if (!isFinite(+pos.target1)) pos.target1 = pos.entry + pos.dir * Math.abs(pos.entry - pos.stop) * 1.5;
  if (!isFinite(+pos.at)) pos.at = Date.now();
  return pos;
}
function setPosition(pos) { save('mp_position', pos); }
function beep(urgent) {
  if (storage('mp_sound', true) === false) return;
  try {
    var ctx = beep._ctx || (beep._ctx = new (window.AudioContext || window.webkitAudioContext)());
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); // browsers start audio suspended until a user gesture
    (urgent ? [0, 0.25, 0.5, 0.9, 1.15, 1.4] : [0, 0.25, 0.5]).forEach(function (d) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.15, ctx.currentTime + d);
      o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.18);
    });
  } catch (e) {}
}
function exitAlert(msg, good) {
  // good: true = green, 'warn' = amber early warning, 'urgent' = big red exit banner
  // Priority queue: a lower-priority alert never overwrites a visible
  // urgent one; queued alerts show one by one after "Got it".
  var prio = alertPriority(good);
  var b0 = $('exitBanner');
  if (b0 && !b0.hidden && prio <= (S._exitPrio || 0)) {
    S._exitQueue = S._exitQueue || [];
    if (S._exitQueue.length < 5) S._exitQueue.push({ msg: msg, good: good });
    if (prio >= 3) { // urgent must never queue silently behind a banner
      beep(true);
      if (navigator.vibrate) { try { navigator.vibrate([200, 100, 200, 100, 300]); } catch (e) {} }
      if ('Notification' in window && Notification.permission === 'granted') { try { new Notification('MarketPulse — Exit Alert', { body: msg, requireInteraction: true }); } catch (e) {} }
    }
    toast(msg);
    return;
  }
  S._exitPrio = prio;
  var urgent = good === 'urgent' || good === false;
  var b = $('exitBanner');
  if (b) {
    b.hidden = false; b.className = urgent ? 'urgent' : good === 'warn' ? 'warn' : good ? 'good' : '';
    b.innerHTML = esc(msg) + '<button class="ghost" id="exitBannerClose">Got it ✕</button>';
    var cb = $('exitBannerClose');
    if (cb) cb.addEventListener('click', function () {
      b.hidden = true; S._exitPrio = 0;
      var nxt = S._exitQueue && S._exitQueue.shift();
      if (nxt) exitAlert(nxt.msg, nxt.good);
    });
    try { b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }
  beep(urgent);
  if (urgent && navigator.vibrate) { try { navigator.vibrate([200, 100, 200, 100, 300]); } catch (e) {} }
  if ('Notification' in window && Notification.permission === 'granted') { try { new Notification(urgent ? 'MarketPulse — Trend Reversed, Exit Now' : 'MarketPulse — Exit Alert', { body: msg, requireInteraction: urgent }); } catch (e) {} }
  toast(msg);
}
function checkPosition(price, opts) {
  var pos = getPosition();
  if (!pos || !price) return;
  var sameSymbol = pos.mode === S.mode && pos.symbol === S.symbol;
  // Price-based stop/target/giveback alerts must fire even while viewing
  // another symbol (independent watcher below feeds the position's own
  // quote); only trend-flip logic needs the on-screen plan.
  if (!sameSymbol && !(opts && opts.watcher)) return;
  var dir = pos.dir, profit = (price - pos.entry) * dir;
  var risk = Math.abs(pos.entry - pos.stop) || 1;
  // Peak: keep exact peak in memory, persist at most every 2s (was a
  // localStorage write on nearly every tick).
  var peakKey = pos.symbol + '|' + pos.at;
  if (!S._peakMem || S._peakMem.key !== peakKey) S._peakMem = { key: peakKey, peak: pos.peak || 0, savedAt: 0 };
  if (profit > S._peakMem.peak) S._peakMem.peak = profit;
  pos.peak = Math.max(pos.peak || 0, S._peakMem.peak);
  if (pos.peak > 0 && Date.now() - S._peakMem.savedAt >= 2000) { S._peakMem.savedAt = Date.now(); setPosition(pos); }
  var fired = pos.fired || {};
  // Re-arm one-shot alerts when price clearly recovers, so a second
  // stop/target/giveback episode in the same trade alerts again.
  var rearmed = false;
  if (fired.stop && dir * (price - pos.stop) > 0.25 * risk) { delete fired.stop; rearmed = true; }
  if (fired.t1 && dir * (pos.target1 - price) > 0.25 * risk) { delete fired.t1; rearmed = true; }
  if (fired.t2 && pos.target2 && dir * (pos.target2 - price) > 0.25 * risk) { delete fired.t2; rearmed = true; }
  if (fired.be && profit < 0.25 * risk) { delete fired.be; rearmed = true; }
  if (fired.giveback && pos.peak > 0 && profit > pos.peak * 0.85) { delete fired.giveback; rearmed = true; }
  if (rearmed) { pos.fired = fired; setPosition(pos); }
  function fire(kind, msg, good) {
    if (fired[kind]) return;
    fired[kind] = 1; pos.fired = fired; setPosition(pos);
    var j = storage('mp_journal', []); if (!Array.isArray(j)) j = []; j.unshift({ at: Date.now(), symbol: pos.symbol, kind: kind, msg: msg });
    save('mp_journal', j.slice(0, 20));
    exitAlert(msg, good);
  }
  var cur = pos.cur != null ? pos.cur : ((S.meta && S.meta.currency) || '');
  if ((dir > 0 && price <= pos.stop) || (dir < 0 && price >= pos.stop))
    fire('stop', '🛑 EXIT NOW — Stop-loss hit (' + fmtPriceTxt(pos.stop, cur) + '). Do not wait, the loss will grow.', 'urgent');
  if (pos.target2 && ((dir > 0 && price >= pos.target2) || (dir < 0 && price <= pos.target2)))
    fire('t2', '🎯🎯 Target 2 reached! Book remaining profit / exit now — do not give it back.', true);
  else if ((dir > 0 && price >= pos.target1) || (dir < 0 && price <= pos.target1))
    fire('t1', '🎯 Target 1 reached! Book half profit, move stop to entry (breakeven) for the rest.', true);
  if (profit >= 0.5 * risk)
    fire('be', '✅ In profit — move stop to entry price (breakeven) so this trade cannot turn into a loss.', true);
  if (pos.peak > 0.5 * risk && profit < pos.peak * 0.6)
    fire('giveback', profit > 0
      ? '⚠️ Profit giving back — over 40% of peak profit gone. Consider exit / book profit now.'
      : '⚠️ Profit is gone — the trade has turned against you. Exit now, do not wait for a recovery.', profit > 0 ? 'warn' : 'urgent');
  // Trend-reversal protection, in two stages, while a marked position is open:
  //  1) Early warning — the decisive signal fades to neutral / odds turn against
  //     the position while still in profit: warn BEFORE the full flip so profit
  //     can be protected (book part, or move the stop to entry).
  //  2) Full reversal — a decisive opposite signal: big urgent exit banner.
  // Both re-arm if the trend recovers in the position's favour, so a second
  // weakening/reversal later in the same trade alerts again.
  var plan = S.tradePlan;
  // Trend flip/weakening use the plan of the timeframe on screen; only
  // apply them when it matches the timeframe the entry was marked on.
  // Price-based stop/target/giveback above always apply.
  if (sameSymbol && plan && plan.main && (!pos.tf || pos.tf === S.tf)) {
    var support = dir * (isFinite(plan.score) ? plan.score : 0); // >0 supports position
    var oddsSupport = plan.oddsUp == null ? 50 : (dir > 0 ? plan.oddsUp : 100 - plan.oddsUp);
    // plan.dir is frozen for the candle (anti-flapping), so also treat a
    // decisive live score+odds swing against the position as a reversal.
    var reversed = (plan.dir !== 0 && plan.dir !== dir) || (support <= -30 && oddsSupport <= 40);
    var strongAgain = plan.dir === dir && support >= 10 && oddsSupport >= 45;
    if (strongAgain && (fired.weakening || fired.flip || pos.weakSince)) {
      delete fired.weakening; delete fired.flip; pos.fired = fired; pos.weakSince = 0; setPosition(pos);
    }
    var weakening = !reversed && profit > 0 && (pos.peak || 0) >= 0.2 * risk &&
      (plan.dir === 0 || support < 15 || oddsSupport < 45 || profit < (pos.peak || 0) * 0.75);
    if (weakening) {
      if (!pos.weakSince) { pos.weakSince = Date.now(); pos.weakLast = Date.now(); setPosition(pos); }
      // Require ~10s of sustained weakening so one noisy tick cannot warn.
      else if (Date.now() - pos.weakSince >= 10000)
        fire('weakening', '⚠️ Trend weakening — protect profit. Consider booking profit, or move your stop to entry now.', 'warn');
    } else if (pos.weakSince && (strongAgain || reversed || Date.now() - (pos.weakLast || pos.weakSince) > 5000)) {
      // Hysteresis: a one-tick flicker out of "weakening" does not reset
      // the 10s timer; only clear recovery, reversal, or a 5s gap does.
      pos.weakSince = 0; setPosition(pos);
    }
    if (weakening) pos.weakLast = Date.now();
    if (reversed)
      fire('flip', profit > 0
        ? '🔄 Trend reversed — exit now to protect profit. Close the position and make a fresh plan.'
        : '🔄 Trend reversed — exit now. Do not let the loss grow; close the position and make a fresh plan.', 'urgent');
  }
  if (Date.now() - pos.at > 2 * 3600 * 1000 && ['1m', '5m', '15m'].indexOf(pos.tf || S.tf) >= 0
      && Date.now() - (pos.lastTimeAlert || 0) > 3600 * 1000) {
    pos.lastTimeAlert = Date.now(); setPosition(pos);
    exitAlert('⏰ 2 hours in this intraday trade — consider a time exit, especially if in profit.', 'warn');
  }
}

/* ---- Independent position/alert watcher ----
   The main polling loop pauses when the tab is hidden and only checks
   the symbol on screen, so a marked position in another symbol (or a
   hidden tab) got no stop/target alert. This watcher fetches the
   position's and alerts' own quotes on its own timer, visible or
   hidden. Honest limit: browsers throttle hidden-tab timers (often to
   ~1/min) and a closed tab cannot alert at all — no free stack fixes
   that without a server push service + subscription. */
function fetchQuoteFor(mode, symbol) {
  if (mode === 'crypto') {
    return raceFirst([
      function () { return fetchJSON('https://api.binance.com/api/v3/ticker/price?symbol=' + encodeURIComponent(symbol), 3000)
        .then(function (j) { var v = j && +j.price; if (!isFinite(v) || v <= 0) throw new Error('empty'); return v; }); },
      function () { return bybitTicker(symbol, 2500).then(function (t) { if (!t || !t.price) throw new Error('empty'); return t.price; }); }
    ]).catch(function () { return null; });
  }
  if (mode === 'mcom') {
    if (!mcxSessionOpen()) return Promise.resolve(null); // closed MCX: Friday close must not fire alerts
    return fetchMcomQuote(symbol).then(function (tv) {
      if (tv && tv.delayed) return null;
      var v = tv && +tv.close; return isFinite(v) && v > 0 ? v : null;
    }).catch(function () { return null; });
  }
  // Yahoo only: TradingView scanner has no tick timestamp, so it could
  // never legitimately win the freshness check below — racing it only
  // discarded fresh Yahoo quotes when TV answered first.
  return yahooQuote(symbol).then(function (q) {
    return (q && isFinite(q.price)) ? { price: q.price, time: q.time || null } : null;
  }).then(function (r) {
    // Closed market / dead feed: a Friday-close price must not fire
    // stop/target/price alerts all weekend. Fresh ticks on reopen will.
    if (!r || !r.time || Date.now() - r.time > 15 * 60 * 1000) return null; // unknown exchange time = stale
    return r.price;
  }).catch(function () { return null; });
}
function watcherTargets() {
  var seen = {}, out = [];
  var pos = getPosition();
  if (pos && pos.symbol) { var k = pos.mode + '|' + pos.symbol; seen[k] = 1; out.push({ mode: pos.mode, symbol: pos.symbol, pos: true }); }
  (S.alerts || []).forEach(function (a) {
    var k2 = a.mode + '|' + a.symbol;
    if (!seen[k2]) { seen[k2] = 1; out.push({ mode: a.mode, symbol: a.symbol }); }
  });
  return out;
}
function runPositionWatcher() {
  if (S._watcherInFlight) return Promise.resolve();
  // Include the on-screen symbol too: with refresh 60s/Off the main poll
  // may not check a marked position for a minute (or never). Skip only
  // when a fresh tick (<6s) just covered it.
  var targets = watcherTargets().filter(function (t) {
    var onScreen = t.mode === S.mode && t.symbol === S.symbol && !document.hidden && !S.paused;
    return !(onScreen && S.lastTickAt && Date.now() - S.lastTickAt < 6000);
  });
  if (!targets.length) return Promise.resolve();
  S._watcherInFlight = true;
  return Promise.all(targets.map(function (t) {
    return fetchQuoteFor(t.mode, t.symbol).then(function (price) {
      if (price == null) return;
      try { checkAlerts(price, t.mode, t.symbol, t.pos ? ((getPosition() || {}).cur || '') : '', true); } catch (e) {}
      if (t.pos) { try { checkPosition(price, { watcher: true }); } catch (e) {} }
    }).catch(function () {});
  })).then(function () { S._watcherInFlight = false; }, function () { S._watcherInFlight = false; });
}
function startPositionWatcher() {
  if (S._watcherTimer) return;
  S._watcherTimer = setInterval(runPositionWatcher, 5000);
  document.addEventListener('visibilitychange', function () {
    runPositionWatcher();
    if (!document.hidden) {
      // Back in foreground: refresh everything now, not on next poll tick.
      try { syncLiveQuote(); } catch (e) {}
      try { _tapeAt = 0; refreshTape(); } catch (e) {}
      try { watchTimer = 0; refreshWatchPrices(); } catch (e) {}
    }
  });
  window.addEventListener('online', function () { runPositionWatcher(); });
}
/* Pure entry/exit decision (regression-tested). Order matters:
   stale data beats everything (never TAKE POSITION on a dead feed,
   including >5min / market-closed), a confirmed candle close beats
   conditional WAIT, then conditional, then intra-candle cross. */
function intradayDecision(o) {
  var dir = o.dir, age = o.age == null ? null : Math.max(0, o.age);
  var bucket = o.bucket || freshnessBucket(o);
  if (bucket === 'loading') return { kind: 'loading', cls: '',
    state: '⏳ WAIT — loading fresh price…',
    why: 'Waiting for the first live price. No entry yet.' };
  if (bucket === 'delayed') {
    // Feed-alive tick 25-60s old + confirmed trigger close may TAKE
    // (labelled delayed, smaller size). >60s, unknown age, stale or
    // closed data still never TAKE.
    if (o.confirmed && !o.conditional && age != null && age > 25 && age <= 60) return { kind: 'triggered', cls: dir > 0 ? 'up' : 'dn',
      state: (dir > 0 ? '🟢 TRIGGERED — clear move confirmed, long plan active' : '🔴 TRIGGERED — clear move confirmed, short plan active') + ' (price delayed ' + Math.round(age) + 's — smaller size)',
      why: 'Clear move confirmed by a candle close. Price is delayed ' + Math.round(age) + 's but updating, so use smaller size and respect your stop-loss (' + (dir > 0 ? 'exit if price falls to it' : 'exit if price rises to it') + ').' };
    return { kind: 'delayed', cls: '',
    state: '⏳ WAIT — tick delayed' + (age != null && age < 9000 ? ' ' + Math.round(age) + 's' : '') + ', feed alive (no entry yet)',
    why: 'Price is delayed' + (age != null && age < 9000 ? ' (' + Math.round(age) + 's old)' : '') +
      ' but still updating. Wait for a fresh price before entering.' };
  }
  if (bucket === 'closed') return { kind: 'closed', cls: 'dn',
    state: '🔒 MARKET CLOSED — no trade until reopen',
    why: 'Market is closed. The price shown is the last price, not live. Wait for reopen.' };
  if (bucket !== 'live') return { kind: 'stale', cls: 'dn',
    state: '⛔ NO-TRADE — price not updating',
    why: age == null || age >= 9000 ? 'No live price yet. Do not enter; wait for the price to update.'
      : 'Price stopped updating ' + Math.round(age) + 's ago. Do not enter on a frozen price.' };
  if (o.conditional && o.confirmed) return { kind: 'conditional', cls: '',
    state: '🟡 WAIT — mixed signals, ' + (dir > 0 ? 'BUY' : 'SELL') + ' watch',
    why: 'Price moved, but signals do not agree yet. Wait for a clear move.' };
  if (o.confirmed) return { kind: 'triggered', cls: dir > 0 ? 'up' : 'dn',
    state: dir > 0 ? '🟢 TRIGGERED — clear move confirmed, long plan active' : '🔴 TRIGGERED — clear move confirmed, short plan active',
    why: dir > 0 ? 'Clear move confirmed by a candle close. Your stop-loss is below entry; exit if price falls to it.' : 'Clear move confirmed by a candle close. For a SHORT your stop-loss is ABOVE entry; exit if price rises to it.' };
  if (o.conditional) return { kind: 'conditional', cls: '',
    state: '🟡 WAIT — mixed signals, ' + (dir > 0 ? 'BUY' : 'SELL') + ' watch',
    why: 'No clear move yet. Wait for a candle to close beyond the trigger price.' };
  if (o.crossed) return { kind: 'ready', cls: '',
    state: '🟠 GET READY — wait for candle close',
    why: 'Price crossed the trigger. Wait for this candle to close beyond it before entering.' };
  return { kind: 'wait', cls: '',
    state: dir > 0 ? '👀 WAIT — no clear move yet, long trigger above' : '👀 WAIT — no clear move yet, short trigger below',
    why: 'No clear move yet. Enter only on a candle close beyond the trigger price.' };
}
function alertPriority(good) { return good === 'urgent' || good === false ? 3 : good === 'warn' ? 2 : 1; }
/* One honest hit-rate line for the What-to-do-now card. Always returns text
   (even while building) so the row is visible from the first paint — before,
   the number was buried inside the Risk:Reward / Signal-strength rows and
   users could not find it. Bracket hit-rate = target-before-stop in past
   ATR-scaled brackets; AI hit-rate = direction calls resolved locally. */
function hitRateLine(main, la, lf, selective, serverMem) {
  var parts = [];
  if (serverMem && serverMem.acc != null && serverMem.n >= 30) parts.push('Past calls right: ' + serverMem.acc + '% of ' + serverMem.n);
  else if (la && la.n >= 10) parts.push('Past calls right: ' + Math.round(la.hits / la.n * 100) + '% of ' + la.n + ' (this browser)');
  else parts.push('Past calls right: still building');
  if (main && main.chance != null) parts.push('target before stop: ' + main.chance + '% of ' + (main.chanceN || 0) + ' past tries');
  else parts.push('target before stop: still building');
  if (lf && lf.n >= 5) parts.push('live calls right: ' + Math.round(lf.hits / lf.n * 100) + '% of ' + lf.n);
  if (selective && selective.acc != null) parts.push('skipping weak setups: ' + selective.acc + '% of ' + selective.n);
  var strong = serverMem && serverMem.strong;
  if (strong && strong.acc != null) parts.push('Strong setups only: ' + strong.acc + '% right (' + strong.hits + ' of ' + strong.n + ' calls)');
  return parts.join(' · ') + ' — past results, not a guarantee';
}
/* "What if I buy/sell NOW?" — enter at the current price (not the trigger):
   next-candle up/down chance + target-before-stop hit rate for that side,
   with the 2×ATR stop / 3×ATR target levels from here. Honest labels only;
   this does not override a WAIT/NO-TRADE verdict. */
function whatIfText(side, price, atr, oddsUp, chance, cur) {
  if (!(price > 0) || !(atr > 0)) return '—';
  var buy = side > 0;
  var dirChance = oddsUp == null ? null : (buy ? oddsUp : 100 - oddsUp);
  var riskD = Math.min(2 * atr, price * 0.25);
  var stop = Math.max(0.00000001, buy ? price - riskD : price + riskD);
  var target = Math.max(0.00000001, buy ? price + riskD * 1.5 : price - riskD * 1.5);
  return (buy ? 'BUY' : 'SELL') + ' now @ ' + fmtPriceTxt(price, cur) +
    ' — chance this candle closes ' + (buy ? 'above' : 'below') + ' previous close ' + (dirChance == null ? 'building' : dirChance + '% (not profit chance from here)') +
    ' · target-before-stop ' + (chance == null ? 'building' : chance + '%') +
    ' · stop ' + fmtPriceTxt(stop, cur) + ' / target ' + fmtPriceTxt(target, cur);
}
/* Re-render card + verdict when the decision actually changes (signature),
   throttled so buttons never rebuild under the finger every tick. */
function maybeRenderIntradayCard(force) {
  if (typeof renderIntradayCard !== 'function' || !S.tradePlan || !S.tradePlan.main) return;
  // Self-heal: if the card is rendering for an index but the options EOD
  // fetch was never kicked (e.g. candle load path changed / hung), start it
  // here; refreshOptionsEod repaints the card when it settles.
  if (!S.optionsEod && !S._optionsReqKey && optionsSymbolFor(S.mode, S.symbol) &&
      typeof refreshOptionsEod === 'function') refreshOptionsEod();
  var plan = S.tradePlan, main = plan.main;
  var tickAt = S.lastTickAt || (S.meta && S.meta.liveTime) || 0;
  var age = tickAt ? Math.floor((Date.now() - tickAt) / 1000) : 9999;
  var price = (S.meta && S.meta.price) || 0;
  var pos = getPosition();
  var sig = [S.mode, S.symbol, S.tf, plan.dir, main.conditional ? 1 : 0,
    Math.round(main.trigger * 100) / 100, Math.round(main.stop * 100) / 100,
    Math.round((plan.score || 0) / 5), plan.oddsUp,
    currentFreshness(age),
    price && main.trigger ? (main.dir > 0 ? price > main.trigger : price < main.trigger) ? 1 : 0 : 0,
    pos ? pos.mode + pos.symbol + pos.dir + pos.entry : '',
    // Hit-rate inputs: without these, a chance/local-accuracy update arriving
    // after first paint never repainted the card, so the hit rate looked missing.
    main.chance == null ? 'chance:x' : 'chance:' + main.chance + '/' + (main.chanceN || 0),
    (function () { try { var la0 = localAcc(); return 'la:' + la0.hits + '/' + la0.n; } catch (e) { return 'la:x'; } })(),
    // Options EOD row state: without this, a fetch resolving after the first
    // render never repainted the card on a closed market (signature unchanged).
    S.optionsEod && S.optionsEod.ok ? 'opt:' + S.optionsEod.symbol + '@' + S.optionsEod.asOf : 'opt:x',
    // Server memory / gate arrival must repaint (hit-rate row + verdict).
    (function () { var m0 = S.chances && S.chances.memory; return m0 ? 'mem:' + (m0.n || 0) + '/' + (m0.acc == null ? 'x' : m0.acc) + '/' + (m0.gateBlocked ? 'gate' + (m0.gateAcc == null ? '' : m0.gateAcc) : 'nogate') : 'mem:x'; })()].join('|');
  var now = Date.now();
  if (!force && sig === S._icSig) return;
  if (!force && now - (S._icRenderedAt || 0) < 1200) {
    if (!S._icTimer) S._icTimer = setTimeout(function () { S._icTimer = null; maybeRenderIntradayCard(true); }, 1200 - (now - (S._icRenderedAt || 0)));
    return;
  }
  S._icSig = sig; S._icRenderedAt = now;
  renderIntradayCard();
}
/* Big AI verdict at the top: should a position be taken right now?
   TAKE POSITION only on a confirmed candle close with agreeing signals;
   otherwise WAIT or NO TRADE. Confidence is the calibrated odds (capped),
   shown with the honest local hit-rate — never an overconfident %. */
/* TAKE gate: chance=null (no resolved bracket history) must NEVER pass —
   unknown odds are a WAIT, not a free pass. */
function verdictTakeAllowed(state, conf, lowConf, chance, opts) {
  // Calibrated TAKE gate (same ATR-normalised rules crypto/stock/MCX):
  // confirmed trigger + conf >=52 (53 if higher timeframe neutral) +
  // bracket chance >=40 (breakeven at 1.5R is 40%). Evidence Low is a
  // 1pp penalty, not a block, when trigger + score agree. Hit-ratio gate
  // is soft (odds already shrunk, smaller size); hard block only when the
  // gated bucket hit <45% AND confidence <55. Chop still WAITs: no
  // trigger close / conditional / conf<52 / chance<40 never TAKE.
  if (!/TRIGGERED/.test(state || '') || conf == null || chance == null || chance < 40) return false;
  opts = opts || {};
  if (opts.gateAcc != null && opts.gateAcc < 45 && conf < 55) return false;
  var effConf = conf - (lowConf && opts.scoreAgree ? 1 : 0);
  if (lowConf && !opts.scoreAgree) return false;
  return effConf >= (opts.mtfNeutral ? 53 : 52);
}
/* Sticky mobile decision strip: symbol + price + verdict + position P/L,
   always reachable with the thumb; tap jumps to the Entry/Exit panel.
   Hidden while the exit banner or the panel itself is on screen. */
function updateDecisionStrip() {
  var el = $('mpDecisionStrip'); if (!el) return;
  var banner = $('exitBanner');
  var panel = $('intradayPanel');
  var panelVisible = false;
  try {
    var sp = $('simplePanel');
    var watchEl = (S.simpleView && sp && !sp.hidden) ? sp : panel;
    if (watchEl && watchEl.getBoundingClientRect) { var r = watchEl.getBoundingClientRect(); panelVisible = r.top < window.innerHeight && r.bottom > 0; }
  } catch (e) {}
  if ((banner && !banner.hidden) || panelVisible || !S.symbol) { el.hidden = true; return; }
  var price = S.meta && S.meta.price;
  var cur = (S.meta && S.meta.currency) || '';
  var verdictEl = $('aiVerdict');
  var verdict = verdictEl ? verdictEl.textContent.replace(/^🤖\s*/, '') : 'WAIT';
  var pos = getPosition(), plTxt = '';
  if (pos && pos.mode === S.mode && pos.symbol === S.symbol && price) {
    var pl = (price - pos.entry) * pos.dir;
    plTxt = ' · ' + (pl >= 0 ? '🟢 +' : '🔴 −') + fmtPriceTxt(Math.abs(pl), cur) + '/qty';
  }
  el.textContent = S.symbol + ' · ' + (price ? fmtPriceTxt(price, cur) : '—') + ' · ' + verdict + plTxt + ' ›';
  el.hidden = false;
}
function liveTakeOk(dir) {
  try {
    var plan = S.tradePlan, main = plan && plan.main;
    var price = S.meta && S.meta.price;
    if (!main || !price || !dir) return false;
    var beyond = dir > 0 ? price - main.trigger : main.trigger - price;
    if (beyond < 0) return false; // fell back through trigger
    if (plan.atr && beyond > 0.5 * plan.atr) return false; // chasing beyond 0.5 ATR: RR ruined
    if (dir > 0 ? price <= main.stop || price >= main.target1 : price >= main.stop || price <= main.target1) return false;
    var risk = Math.abs(price - main.stop), reward = Math.abs(main.target1 - price);
    return risk > 0 && reward / risk >= 1.0;
  } catch (e) { return false; }
}
function renderVerdict(state, dir, why) {
  var el = $('aiVerdict'); if (!el) return;
  var odds = S.chances && S.chances.horizons && S.chances.horizons[1] ? S.chances.horizons[1].p : null;
  var conf = odds == null ? null : (dir > 0 ? odds : 100 - odds);
  var la = null; try { la = localAcc(); } catch (e) {}
  var hitTxt = la && la.n >= 10 ? ' · past calls right: ' + Math.round(la.hits / la.n * 100) + '% of ' + la.n + ' (this browser)' : ' · past calls: still building';
  try { var lfAll = storage('mp_local_acc_live', {}); var lfRec = lfAll[S.mode + '|' + S.symbol + '|' + S.tf];
    hitTxt += lfRec && lfRec.n >= 5 ? ' · live calls right: ' + Math.round(lfRec.hits / lfRec.n * 100) + '% of ' + lfRec.n : '';
  } catch (e) {}
  var lowConf = S.chances && /low/i.test(String(S.chances.confidence || ''));
  var memV = S.chances && S.chances.memory ? S.chances.memory : null;
  if (memV && memV.acc != null && memV.n) hitTxt = ' · past calls right: ' + memV.acc + '% of ' + memV.n + hitTxt.replace(/^ · past calls right: [^·]*/, '');
  var planV = S.tradePlan;
  var scoreAgree = !!(planV && dir && Math.abs(planV.score || 0) >= 20 && (planV.score > 0) === (dir > 0));
  var mtfNeutral = !!(S.chances && S.chances.mtf && S.chances.mtf.dir === 0) ||
    !!(S.mtf && S.mtf.key === S.mode + '|' + S.symbol && S.mtf.dir === 0);
  var gateHard = !!(memV && memV.gateBlocked && memV.gateAcc != null && memV.gateAcc < 45 && conf != null && conf < 55);
  var verdict, cls;
  if (/MARKET CLOSED/.test(state)) { verdict = '⛔ AI VERDICT: NO TRADE — market closed'; cls = 'notrade'; }
  else if (/not updating|data stale/.test(state)) { verdict = '⛔ AI VERDICT: NO TRADE — price not updating'; cls = 'notrade'; }
  else if (gateHard) { verdict = '⏳ AI VERDICT: WAIT — past calls were weak here (' + (memV.gateNote || 'poor past results') + ')'; cls = 'wait'; }
  else if (verdictTakeAllowed(state, conf, lowConf, planV && planV.main ? planV.main.chance : null,
      { gateAcc: memV && memV.gateBlocked ? memV.gateAcc : null, scoreAgree: scoreAgree, mtfNeutral: mtfNeutral }) && liveTakeOk(dir)) {
    verdict = '✅ AI VERDICT: TAKE POSITION — clear move confirmed, ' + (dir > 0 ? 'BUY / LONG' : 'SELL / SHORT') +
      (memV && memV.gateBlocked ? ' (smaller size — ' + (memV.gateNote || 'past calls were weak here') + ')' : '') +
      (conf != null && conf >= 55 && memV && memV.strong ? ' (strong setup — past strong calls ' + memV.strong.acc + '% right, ' + memV.strong.hits + ' of ' + memV.strong.n + ')' : '') +
      (/delayed/.test(state) ? ' (price delayed — smaller size)' : '');
    cls = 'take' + (dir > 0 ? '' : ' short');
  }
  else { verdict = '⏳ AI VERDICT: WAIT — no clear move yet' + (dir ? ', watch for ' + (dir > 0 ? 'BUY' : 'SELL') + ' trigger' : ''); cls = 'wait'; }
  S._verdict = { cls: cls, verdict: verdict, why: why, state: state, dir: dir };
  el.className = 'aipill ' + cls;
  var short = cls.indexOf('take') === 0 ? '✅ TAKE ' + (dir > 0 ? 'BUY' : 'SELL')
    : cls === 'notrade' ? '⛔ NO TRADE'
    : '⏳ WAIT' + (dir ? ' · ' + (dir > 0 ? 'BUY' : 'SELL') + ' watch' : '');
  var confShown = conf != null && conf >= 50 ? conf : null; // never show <50% beside a BUY/SELL watch
  var hitPill = memV && memV.acc != null && memV.n ? ' · past right ' + memV.acc + '% of ' + memV.n : (la && la.n >= 10 ? ' · past right ' + Math.round(la.hits / la.n * 100) + '% of ' + la.n : '');
  el.textContent = '🤖 ' + short + (confShown != null ? ' ' + confShown + '%' : '') + hitPill;
  var det = $('aiVerdictDetail');
  if (det) det.innerHTML = '<b>' + esc(verdict) + '</b> — ' + esc(why) + (confShown != null ? ' Chance ' + confShown + '%: about ' + confShown + ' of 100 similar past moves went this way, ' + (100-confShown) + ' went the other way. Not a guarantee. Decide your stop-loss before entry.' : conf != null ? ' Chance is only ' + conf + '% for this side — that is why this is WAIT.' : '') + esc(hitTxt) + '. Educational only, not financial advice.';
  if (!el.dataset.bound) {
    el.dataset.bound = '1';
    el.addEventListener('click', function () {
      var d = $('aiVerdictDetail'); if (!d) return;
      d.hidden = !d.hidden;
      el.setAttribute('aria-expanded', d.hidden ? 'false' : 'true');
    });
  }
}
function renderIntradayCard() {
  try { updateDecisionStrip(); } catch (e) {}
  var box = $('intradayCard'); if (!box) return;
  if (!S.candles || S.candles.length < 5 || !S.tradePlan) { box.innerHTML = '<b>Intraday Entry / Exit</b><div class="muted small">Load a symbol…</div>'; return; }
  var plan = S.tradePlan, main = plan.main, price = (S.meta && S.meta.price) || last(S.candles).c;
  var cur = (S.meta && S.meta.currency) || '';
  var tickAt = S.lastTickAt || (S.meta && S.meta.liveTime) || 0;
  var age = tickAt ? Math.floor((Date.now() - tickAt) / 1000) : 9999;
  var vwap = S.ind ? last(S.ind.vwap) : null;
  var daily = (typeof getDailyContext === 'function') ? getDailyContext() : null;
  var prevDay = daily ? previousDayFromDaily(daily, S.mode, S.symbol, S.tf) : null;
  var cpr = prevDay ? cprPivots(prevDay) : null;
  var closedIdx = (typeof lastClosedIdx === 'function') ? lastClosedIdx(S.candles, S.tf) : S.candles.length - 2;
  var closed = closedIdx >= 0 ? S.candles[closedIdx] : null;
  if (closed && closed.synthetic) closed = null; // bridged flat bar is not confirmation
  var dir = main.dir;
  var confirmed = closed ? (dir > 0 ? closed.c > main.trigger : closed.c < main.trigger) : false;
  // Cross hysteresis: price must clear the trigger by a small buffer to enter
  // GET READY and fall back inside by the same buffer to leave it.
  var crossBuf = (plan.atr || 0) * 0.05;
  var beyond = dir > 0 ? price - main.trigger : main.trigger - price;
  // Latch keyed by direction + trigger with tolerance: exact-float equality
  // lost the latch whenever the trigger moved a tick, flapping GET READY.
  if (beyond > crossBuf) S._crossLatch = { dir: dir, trigger: main.trigger };
  else if (beyond < -crossBuf) S._crossLatch = null;
  var crossed = !!(S._crossLatch && S._crossLatch.dir === dir &&
    Math.abs(S._crossLatch.trigger - main.trigger) <= Math.max(crossBuf * 2, main.trigger * 0.0005));
  var dec = intradayDecision({ dir: dir, age: age, bucket: currentFreshness(age), confirmed: confirmed, conditional: !!(plan.main && plan.main.conditional), crossed: crossed });
  var state = dec.state, cls = dec.cls, why = dec.why;
  S._icCrossedShown = crossed; S._icTriggerShown = main.trigger; S._icDirShown = dir;
  S._whatIf = { atr: plan.atr, oddsUp: plan.oddsUp, bullChance: plan.bull ? plan.bull.chance : null, bearChance: plan.bear ? plan.bear.chance : null };
  if (typeof renderVerdict === 'function') renderVerdict(state, dir, why);
  function row(k, v) { return '<div class="ic-row"><span>' + k + '</span><b>' + v + '</b></div>'; }
  var dist = Math.abs(main.trigger - price);
  var posNow = getPosition();
  var posHtml = '';
  if (posNow && posNow.mode === S.mode && posNow.symbol === S.symbol) {
    var pl = (price - posNow.entry) * posNow.dir;
    posHtml = row('My position', (posNow.dir > 0 ? 'BUY' : 'SHORT') + ' @ ' + fmtPriceTxt(posNow.entry, cur) + ' · <span id="mpPosPl">now ' + (pl >= 0 ? '🟢 profit ' : '🔴 loss ') + fmtPriceTxt(Math.abs(pl), cur) + '/qty</span>') +
      '<div class="ic-row"><span>Closed the position?</span><button class="ghost" data-mp-pos="clear">✔ I exited, stop tracking</button></div>';
  } else {
    posHtml = '<div class="ic-row"><span>Already bought/sold in your app? Mark it here to get exit alerts (this does not place any order)</span><span>' +
      '<button class="ghost" data-mp-pos="buy">✅ I took BUY entry</button> ' +
      '<button class="ghost" data-mp-pos="short">✅ I took SHORT entry</button></span></div>';
  }
  var atrNow = S.ind ? last(S.ind.atr) : null;
  var volWarn = (atrNow && price && atrNow / price > 0.02) ? '<div class="muted small">⚠️ Very high volatility (ATR ' + (atrNow / price * 100).toFixed(1) + '%) — use small quantity or NO-TRADE; big swings likely.</div>' : '';
  // With an open position, show the POSITION's own stop/targets (correct side
  // for its direction) — not the opposite plan's levels, which looked wrong-sided.
  var hasPos = posNow && posNow.mode === S.mode && posNow.symbol === S.symbol;
  var dispStop = hasPos ? posNow.stop : main.stop;
  var dispT1 = hasPos ? posNow.target1 : main.target1;
  var dispT2 = hasPos ? posNow.target2 : main.target2;
  var posSide = hasPos ? (posNow.dir > 0 ? 'BUY' : 'SHORT') : '';
  var laCard = null, lfCard = null;
  try { laCard = localAcc(); } catch (e) {}
  try { lfCard = storage('mp_local_acc_live', {})[S.mode + '|' + S.symbol + '|' + S.tf] || null; } catch (e) {}
  var trigDistTxt = beyond > 0 ? 'already beyond by ' + dist.toFixed(1) + ' pts' : dist.toFixed(1) + ' pts away';
  box.innerHTML = '<div class="ic-head"><b>🎯 What to do now? (Entry / Exit)</b><span class="' + cls + '"><b>' + state + '</b></span></div>' + volWarn + posHtml +
    '<div class="ic-why"><b>Reason:</b> ' + why + '</div>' +
    row('🎯 Past calls right', hitRateLine(main, laCard, lfCard, S.chances && S.chances.memory ? S.chances.memory.selective : null, S.chances && S.chances.memory ? S.chances.memory : null)) +
    row('🤔 What if I buy / sell now?', '<span id="mpWhatIfBuy">' + whatIfText(1, price, plan.atr, plan.oddsUp, plan.bull ? plan.bull.chance : null, cur) + '</span><br><span id="mpWhatIfSell">' + whatIfText(-1, price, plan.atr, plan.oddsUp, plan.bear ? plan.bear.chance : null, cur) + '</span>') +
    row('Entry trigger (candle close ' + (dir > 0 ? 'above' : 'below') + (main.triggerSrc ? ' · ' + main.triggerSrc : '') + ')', '<span id="mpTrigVal">' + fmtPriceTxt(main.trigger, cur) + ' · ' + trigDistTxt + '</span> · now <span id="mpNowPrice">' + fmtPriceTxt(price, cur) + '</span>') +
    row(hasPos ? 'Your stop-loss (' + posSide + ' position, exit if hit)' : 'Stop-loss (exit if hit)', fmtPriceTxt(dispStop, cur)) +
    row(hasPos ? 'Your Target 1 / Target 2 (' + posSide + ')' : 'Target 1 / Target 2', fmtPriceTxt(dispT1, cur) + ' / ' + fmtPriceTxt(dispT2, cur)) +
    row('Risk : Reward', '1 : ' + main.rr + (main.chance == null ? ' · hit rate unknown yet — WAIT, not TAKE' : '')) +
    (vwap ? row('VWAP', fmtPriceTxt(vwap, cur) + (price >= vwap ? ' · price above (buyers intraday)' : ' · price below (sellers intraday)')) : '') +
    (cpr ? row('CPR (TC / Pivot / BC)', fmtPriceTxt(cpr.TC, cur) + ' / ' + fmtPriceTxt(cpr.P, cur) + ' / ' + fmtPriceTxt(cpr.BC, cur) + (price > cpr.TC ? ' · above CPR' : price < cpr.BC ? ' · below CPR' : ' · inside CPR = range, avoid breakout entries')) : '') +
    (function () {
      var o = activeOptionsEod();
      if (!o) {
        // Always paint the row for index symbols from the first render:
        // previously the row only appeared after the EOD fetch resolved AND
        // a repaint happened, so on a closed market (no tick-driven
        // repaints) users saw no PCR/max-pain row at all.
        var wantSym = optionsSymbolFor(S.mode, S.symbol);
        if (!wantSym) return '';
        return row('Options EOD (PCR / max pain)', S._optionsReqKey === wantSym
          ? 'loading previous-session EOD…'
          : 'could not be loaded right now — check the live NSE option chain');
      }
      var g = o.signals;
      var pcrTxt = g.pcrOi != null ? g.pcrOi.toFixed(2) : '—';
      var nearTxt = g.nearAtm && g.nearAtm.pcrOi != null ? ' · near-ATM PCR ' + g.nearAtm.pcrOi.toFixed(2) : '';
      var mpTxt = g.maxPain != null ? fmtPriceTxt(g.maxPain, cur) + (isFinite(+g.maxPainDistPct) && g.maxPainDistPct != null ? ' (' + (+g.maxPainDistPct >= 0 ? '+' : '') + (+g.maxPainDistPct).toFixed(2) + '% vs EOD spot)' : '') : '—';
      var wallTxt = (g.resistance ? ' · CE wall (resistance) ' + fmtPriceTxt(g.resistance.strike, cur) : '') +
        (g.support ? ' · PE wall (support) ' + fmtPriceTxt(g.support.strike, cur) : '');
      var expTxt = g.frontExpiry ? ' · expiry ' + esc(String(g.frontExpiry).slice(0, 20)) + (isFinite(+g.daysToExpiry) && g.daysToExpiry != null ? ' (' + Math.round(+g.daysToExpiry) + 'd)' : '') : '';
      var nudgeTxt = S.chances && S.chances.options && S.chances.options.nudgePp
        ? ' · odds nudge ' + (S.chances.options.nudgePp > 0 ? '+' : '') + S.chances.options.nudgePp + 'pp (max ±2, context only)' : '';
      return row('Options EOD (PCR / max pain)', 'PCR(OI) ' + pcrTxt + nearTxt + ' · max pain ' + mpTxt + wallTxt + expTxt +
        ' · ' + esc(o.freshness || ('EOD ' + o.asOf)) + nudgeTxt);
    })() +
    (function () {
      var atr = S.ind ? last(S.ind.atr) : null;
      var risk = hasPos ? Math.abs(posNow.entry - posNow.stop) : Math.abs(main.trigger - main.stop);
      var zone = atr ? fmtPriceTxt(main.trigger - dir * 0.1 * atr, cur) + ' – ' + fmtPriceTxt(main.trigger + dir * 0.1 * atr, cur) : fmtPriceTxt(main.trigger, cur);
      var riskBudget = cur === '$' ? 100 : 1000; // 1% of $10,000 / ₹1,00,000 example
      var qty = risk > 0 ? Math.floor(riskBudget / risk) : null;
      var strength = main.chance != null ? (main.chance >= 60 ? '🟢 Strong' : main.chance >= 50 ? '🟡 Moderate' : '🔴 Weak') + ' · ' + main.chance + '% past hit-rate' : '⚪ Building (not enough history)';
      var mtfTxt = S.chances && S.chances.mtf ? ' · ' + S.chances.mtf.tf.toUpperCase() + ' trend ' + (S.chances.mtf.dir > 0 ? 'up' : 'down') + (S.chances.mtf.agree ? ' (agrees)' : ' (disagrees)') : '';
      var laTxt = S.chances && S.chances.localAcc ? ' · local accuracy ' + S.chances.localAcc.acc + '% (' + S.chances.localAcc.n + ' resolved)' : '';
      return row('Entry zone (after candle close)', zone) +
        row('Signal strength', strength + mtfTxt + laTxt) +
        (qty != null ? row('Position size hint', qty > 0 ? 'Risk 1% of ' + (cur === '$' ? '$10,000 ($100)' : '₹1,00,000 (₹1,000)') + ' ≈ ' + qty + ' qty · risk/qty ' + fmtPriceTxt(risk, cur) : '⚠️ Even 1 qty risks ' + fmtPriceTxt(risk, cur) + ', more than the 1% budget — skip or use a smaller instrument') : '') +
        row('Exit plan', 'At Target 1, book half profit and move stop to entry (breakeven), then ' + (atr ? fmtPriceTxt(atr, cur) + ' (1 ATR) trailing stop' : 'trailing stop') + '; stop hit = exit, no averaging') +
        '<div class="ic-row"><span>Exit / entry alerts</span><span><button class="ghost" data-mp-alert="' + main.trigger + '" data-mp-side="' + (dir > 0 ? 'above' : 'below') + '">🔔 Trigger alert</button> <button class="ghost" data-mp-alert="' + dispStop + '" data-mp-side="' + ((hasPos ? posNow.dir : dir) > 0 ? 'below' : 'above') + '">🔔 Stop alert</button> <button class="ghost" data-mp-test="1">🔔 Test alert</button></span></div>';
    })() +
    (function () {
      var notes = [];
      var ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      var mins = ist.getHours() * 60 + ist.getMinutes(), dow = ist.getDay();
      if (S.mode === 'stock' && (dow === 0 || dow === 6 || mins < 555 || mins > 930)) notes.push('Indian stock market is closed now (9:15 AM–3:30 PM IST, Mon–Fri, holidays excepted) — this plan is for the next session, prices will gap.');
      if (S.mode === 'mcom' && (dow === 0 || dow === 6 || mins < 540 || mins > 1410)) notes.push('MCX is closed now (9:00 AM–11:30 PM IST, Mon–Fri, holidays excepted) — this plan is for the next session.');
      if (/NSEI|NIFTY|NSEBANK|BANKNIFTY|SENSEX/i.test(S.symbol || '')) notes.push('Options traders: check expiry day, premium decay (theta) and lot size on your broker first — spot direction alone does not make an option profitable, especially on expiry day.');
      var optNow = activeOptionsEod();
      if (optNow) {
        notes.push('PCR / max-pain above are previous-session EOD (NSE F&O bhavcopy, ' + optNow.asOf + '), not live intraday chain data — positions change intraday, so verify the live chain on your broker before option trades. Educational only, not financial advice.');
      } else if (optionsSymbolFor(S.mode, S.symbol)) {
        notes.push(S._optionsReqKey === optionsSymbolFor(S.mode, S.symbol)
          ? 'PCR / max-pain (previous-session EOD) loading…'
          : 'PCR / max-pain (previous-session EOD) could not be loaded right now — check the live NSE option chain before option trades. Educational only, not financial advice; verify price on your broker.');
      } else {
        notes.push('PCR / max-pain need live option-chain data, which this feed does not provide — check NSE option chain before option trades. Educational only, not financial advice; verify price on your broker.');
      }
      return '<div class="muted small">' + notes.join(' ') + '</div>';
    })();
  try { if (S.simpleView) renderSimpleView(); } catch (e) {}
}

/* Per-second lightweight refresh of the "What to do now?" card: only the
 * live numbers (position profit/loss, trigger distance, current price)
 * change in place. The full card is NOT rebuilt every second, so buttons
 * never move under the finger and there is no mobile jank — but profit /
 * loss now moves with every tick instead of waiting for the 10s/15s
 * re-evaluation. A full rebuild happens only if the trigger-cross state
 * actually flips. */
function updateIntradayLive(price) {
  try { var sp = $('simplePrice'); if (sp && S.simpleView && price > 0) { var curS = (S.meta && S.meta.currency) || ''; sp.innerHTML = '<span class="liveprice-dot" aria-hidden="true"></span>' + esc(fmtPrice(price, curS)) + (S.usdInr && curS !== '₹' ? ' <small class="inr-note">≈ ₹' + (price * S.usdInr).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + '</small>' : ''); } } catch (e) {}
  if (!price || !isFinite(price) || price <= 0) return;
  var cur = (S.meta && S.meta.currency) || '';
  var pos = getPosition();
  var plEl = $('mpPosPl');
  if (plEl && pos && pos.mode === S.mode && pos.symbol === S.symbol) {
    var pl = (price - pos.entry) * pos.dir;
    plEl.textContent = 'now ' + (pl >= 0 ? '🟢 profit ' : '🔴 loss ') + fmtPriceTxt(Math.abs(pl), cur) + '/qty';
  }
  var trigEl = $('mpTrigVal'), nowEl = $('mpNowPrice');
  if (trigEl && S._icTriggerShown != null) {
    var beyond0 = S._icDirShown > 0 ? price - S._icTriggerShown : S._icTriggerShown - price;
    trigEl.textContent = fmtPriceTxt(S._icTriggerShown, cur) + ' · ' +
      (beyond0 > 0 ? 'already beyond by ' : '') + Math.abs(S._icTriggerShown - price).toFixed(1) + ' pts' + (beyond0 > 0 ? '' : ' away');
  }
  if (nowEl) nowEl.textContent = fmtPriceTxt(price, cur);
  // What-if buy/sell-now levels follow the live price every second.
  if (S._whatIf) {
    var wb = $('mpWhatIfBuy'), ws = $('mpWhatIfSell');
    if (wb) wb.textContent = whatIfText(1, price, S._whatIf.atr, S._whatIf.oddsUp, S._whatIf.bullChance, cur);
    if (ws) ws.textContent = whatIfText(-1, price, S._whatIf.atr, S._whatIf.oddsUp, S._whatIf.bearChance, cur);
  }
  if (S._icTriggerShown != null && S._icDirShown) {
    var beyond = S._icDirShown > 0 ? price - S._icTriggerShown : S._icTriggerShown - price;
    // Same hysteresis buffer as the full render — crossing by a tick must not
    // rebuild the card back and forth (GET READY flapping under the finger).
    var buf = S.tradePlan && S.tradePlan.atr ? S.tradePlan.atr * 0.05 : 0;
    var crossedNow = S._icCrossedShown ? beyond > -buf : beyond > buf;
    if (crossedNow !== !!S._icCrossedShown) renderIntradayCard();
  }
}

function tickClocks() {
  function f(tz) { try { return new Date().toLocaleTimeString('en-GB', { timeZone: tz, hour12: false }); } catch (e) { return ''; } }
  if ($('clockIn')) $('clockIn').textContent = fmtIstHms(Date.now());
  if ($('clockUtc')) $('clockUtc').textContent = f('UTC');
  if ($('clockNy')) $('clockNy').textContent = f('America/New_York');
  // live seconds-since-update counter next to the timestamp
  if ($('updatedAt') && S.lastUpdate) {
    // Freshness is judged by the EXCHANGE tick time, not when we last fetched:
    // a frozen feed keeps returning the same old tick and must look stale.
    var tickAt = S.lastTickAt || (S.meta && S.meta.liveTime) || 0;
    var age = tickAt ? Math.max(0, Math.floor((Date.now() - tickAt) / 1000)) : 9999;
    var ageTxt = age >= 9000 ? 'time unknown' : age < 60 ? age + 's old' : (Math.floor(age / 60) + 'm ' + (age % 60) + 's old');
    var bucket0 = currentFreshness(age);
    var stale = !S.paused && bucket0 === 'stale';
    var closedMkt = !S.paused && bucket0 === 'closed';
    var delayed = !S.paused && bucket0 === 'delayed';
    $('updatedAt').textContent = (closedMkt ? '🔒 MARKET CLOSED · ' : stale ? '⚠ STALE DATA · ' : delayed ? '⏳ TICK DELAYED · feed alive · ' : '') +
      (tickAt ? 'Last tick ' + fmtIstHms(tickAt) + ' IST · ' + ageTxt : 'Waiting for first tick') + (S.paused ? '  (paused)' : '');
    $('updatedAt').style.color = stale || delayed || closedMkt ? '#f59e0b' : '';
    if ($('simpleFresh')) $('simpleFresh').textContent = simpleFreshText(bucket0, tickAt, age) + ' · ' + simpleSourceText(S.mode);
    if (closedMkt && $('liveTxt')) $('liveTxt').textContent = '🔒 CLOSED' + (tickAt ? ' · last tick ' + fmtIstHms(tickAt) + ' IST' : '');
    else if (stale && !S.paused && $('liveTxt')) $('liveTxt').textContent = '⚠ STALE ' + (age >= 9000 ? '· no tick' : age + 's');
    else if (delayed && $('liveTxt')) $('liveTxt').textContent = '⏳ DELAYED · tick ' + age + 's';
    // Rebuild the entry/exit card only when freshness state changes, not every
    // second — full DOM rebuild each tick caused mobile jank and recreated
    // buttons under the user's finger.
    var bucket = S.paused ? 'p' : bucket0;
    if (S._icBucket !== bucket) { S._icBucket = bucket; if (typeof renderIntradayCard === 'function') renderIntradayCard(); }
    // Every second: profit/loss + trigger distance follow the latest price,
    // even between ticks (sparse feeds) — numbers only, no card rebuild.
    if (!S.paused && S.meta && S.meta.price != null && typeof updateIntradayLive === 'function') {
      try { updateIntradayLive(S.meta.price); } catch (e) {}
    }
  }
  updateLiveCountdowns();
}
function loadFG() {
  fetchJSON('https://api.alternative.me/fng/?limit=1').then(function (j) {
    var d = j.data && j.data[0]; if (!d) return;
    var v = +d.value;
    S.fearGreed = { value: v, label: d.value_classification };
    $('fgChip').textContent = 'Fear & Greed: ' + v + ' · ' + d.value_classification;
    $('fgChip').style.borderColor = v < 25 ? '#ea3943' : v > 75 ? '#16c784' : '#f0b90b';
    if (picksState.results.length) renderPicksSentiment(picksState.results);
  }).catch(function () { $('fgChip').textContent = 'Fear & Greed: —'; });
}
function loadUsdInr() {
  var cached = storage('mp_usdinr', null);
  if (cached && cached.rate) S.usdInr = cached.rate;
  if (cached && cached.rate && Date.now() - cached.at < 6 * 3600 * 1000) return;
  fetchJSON('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', 9000).then(function (j) {
    var rate = j && j.usd && +j.usd.inr;
    if (!rate) return;
    S.usdInr = rate;
    save('mp_usdinr', { at: Date.now(), rate: rate });
    renderQuote();
  }).catch(function () { /* keep the last cached rate */ });
}
function applyTheme(t) {
  S.settings.theme = t; save('mp_theme', t);
  if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  var tb = $('themeBtn'); tb.textContent = t === 'light' ? '🌙' : '☀️';
  tb.setAttribute('aria-pressed', String(t === 'light'));
  tb.setAttribute('aria-label', t === 'light' ? 'Light mode on — tap for dark mode' : 'Dark mode on — tap for light mode');
  tb.title = t === 'light' ? 'Light mode ON — tap for dark' : 'Dark mode ON — tap for light';
  drawChart();
}
function applyBrand() {
  var b = S.settings.brand || 'MarketPulse';
  $('brandName').textContent = b;
  document.title = b + ' Pro — Free Stock & Crypto Analyzer | Natwar Rathore';
  var f = $('footBrand'); if (f) f.textContent = b + ' Pro';
}

/* Deep-link canonicalisation: ?symbol=btc -> BTCUSDT crypto,
   ?symbol=SILVER -> MCX SI=F, Bank Nifty aliases -> ^NSEBANK stock
   (Yahoo symbol; server memory canonicalises it back to the worker lane). */
function canonicalDeepLink(mode, symbol) {
  var sym = String(symbol || '').trim();
  var up = sym.toUpperCase();
  if (['^NSEBANK', 'NSEBANK', 'BANKNIFTY', 'BANK NIFTY', 'NIFTYBANK', '^NIFTYBANK', 'NIFTY BANK', 'BANKNIFTY50'].indexOf(up) >= 0)
    return { mode: 'stock', symbol: '^NSEBANK' };
  if (INDEX_ALIASES[up]) return { mode: 'stock', symbol: INDEX_ALIASES[up] };
  if (MCX_ALIASES[up] && mode !== 'crypto') return { mode: 'mcom', symbol: MCX_ALIASES[up] };
  if (mode === 'mcom' && MCX_ALIASES[up]) return { mode: 'mcom', symbol: MCX_ALIASES[up] };
  if (mode === 'crypto' || /^[A-Za-z]{2,10}$/.test(sym) && CRYPTO_POPULAR.some(function (x) { return x[0] === up + 'USDT'; })) {
    // Already-quoted pairs stay intact: ETHBTC must not become ETHBTCUSDT.
    var quotes = ['USDT', 'USDC', 'FDUSD', 'BTC', 'ETH', 'BNB', 'USD', 'EUR', 'GBP', 'TRY', 'BRL'];
    for (var qi = 0; qi < quotes.length; qi++) {
      var q = quotes[qi];
      if (up.length > q.length + 1 && up.slice(up.length - q.length) === q) return { mode: 'crypto', symbol: up };
    }
    if (/^[A-Z0-9]{2,15}$/.test(up)) return { mode: 'crypto', symbol: up + 'USDT' };
  }
  if (mode === 'stock' && INDEX_ALIASES[up]) return { mode: 'stock', symbol: INDEX_ALIASES[up] };
  // Charset/length gate: crafted links must not inject WS streams or bloat storage.
  if (mode === 'crypto') return /^[A-Z0-9]{5,20}$/.test(up) ? { mode: 'crypto', symbol: up } : { mode: 'crypto', symbol: 'BTCUSDT' };
  if (mode === 'mcom') return { mode: 'mcom', symbol: MCX_CONVERSION[sym] ? sym : 'GC=F' };
  if (/^[A-Za-z0-9.^=_-]{1,20}$/.test(sym)) return { mode: 'stock', symbol: sym };
  return { mode: 'stock', symbol: '^NSEI' };
}
/* ---------- init ---------- */
function init() {
  applyBrand();
  applyTheme(S.settings.theme || 'dark');
  var soundBtn = $('soundBtn');
  function paintSound() { var on = storage('mp_sound', true) !== false; if (soundBtn) { soundBtn.textContent = on ? '🔊' : '🔇'; soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); soundBtn.title = on ? 'Alert sound ON — tap to mute' : 'Alert sound OFF — tap to unmute'; } }
  paintSound();
  if (soundBtn) soundBtn.addEventListener('click', function () { var on = storage('mp_sound', true) !== false; save('mp_sound', !on); paintSound(); toast(!on ? '🔊 Alert sound ON' : '🔇 Alert sound OFF'); if (!on) beep(false); });
  var params = new URLSearchParams(location.search);
  if (params.get('embed') === '1') document.body.classList.add('embed');
  if (!params.get('symbol') && !params.get('type')) {
    var lastView = storage('mp_lastView', null);
    if (lastView && ['stock', 'crypto', 'mcom'].indexOf(lastView.mode) >= 0 && lastView.symbol) {
      S.mode = lastView.mode; S.symbol = lastView.symbol;
      if (lastView.tf) S.tf = normalizeTf(lastView.tf) || S.tf;
    }
  }
  if (['stock', 'crypto', 'mcom'].indexOf(params.get('type')) >= 0) S.mode = params.get('type');
  if (params.get('symbol')) S.symbol = params.get('symbol');
  var canon = canonicalDeepLink(S.mode, S.symbol);
  S.mode = canon.mode; S.symbol = canon.symbol;
  if (S.mode === 'mcom' && !MCX_CONVERSION[S.symbol]) S.symbol = 'GC=F'; // MCX deep links open on Gold
  if (params.get('tf')) S.tf = normalizeTf(params.get('tf')) || S.tf;

  // mode + timeframe
  function switchMode(mode) {
    if (mode === S.mode) {
      $('searchInput').focus();
      if (mode === 'mcom') renderSuggest(mcomSuggestItems(''));
      return;
    }
    // Switching asset class must load a valid default for that class so live
    // polling never keeps a symbol from the previous market type.
    var byMode0 = storage('mp_lastByMode', {});
    var sym = (byMode0 && byMode0[mode]) || (mode === 'stock' ? '^NSEI' : mode === 'crypto' ? 'BTCUSDT' : 'GC=F');
    S.mode = mode;
    if (mode === 'mcom' && MCX_CONVERSION[S.symbol]) sym = S.symbol; // keep a valid MCX contract if one is loaded
    setModeUI();
    loadSymbol(mode, sym);
    $('searchInput').focus();
    if (mode === 'mcom') renderSuggest(mcomSuggestItems(''));
  }
  $('tabStock').addEventListener('click', function () { switchMode('stock'); });
  $('tabCrypto').addEventListener('click', function () { switchMode('crypto'); });
  $('tabMcom').addEventListener('click', function () { switchMode('mcom'); });
  $$('#tfBar button').forEach(function (b) {
    b.addEventListener('click', function () { loadSymbol(S.mode, S.symbol, b.getAttribute('data-tf')); });
  });
  // search
  var deb;
  $('searchInput').addEventListener('input', function () { clearTimeout(deb); deb = setTimeout(onSearchInput, 140); });
  $('searchInput').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { if (suggestItems.length && suggestSel >= 0) pickSuggest(suggestSel); else doSearch($('searchInput').value); }
    else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!suggestItems.length) return;
      suggestSel = clamp(suggestSel + (ev.key === 'ArrowDown' ? 1 : -1), 0, suggestItems.length - 1);
      $$('#suggestBox button').forEach(function (bb, i) { bb.classList.toggle('sel', i === suggestSel); });
    } else if (ev.key === 'Escape') hideSuggest();
  });
  document.addEventListener('click', function (ev) {
    if ($('suggestBox').contains(ev.target) || ev.target === $('searchInput')) return;
    if (ev.target.closest && ev.target.closest('#tabStock, #tabCrypto, #tabMcom')) return;
    hideSuggest();
  });
  $('searchBtn').addEventListener('click', function () { doSearch($('searchInput').value); });
  /* Exchange metadata is ~MBs: fetch on first search focus, not at startup */
  $('searchInput').addEventListener('focus', function () { loadExchangeSymbols(); }, { once: true });
  /* MCX mode: open the full commodity list immediately on focus so symbols are discoverable */
  $('searchInput').addEventListener('focus', function () {
    if (S.mode !== 'mcom') return;
    var inp = $('searchInput');
    if (inp.value && typeof inp.select === 'function') { try { inp.select(); } catch (e) {} }
    renderSuggest(mcomSuggestItems(''));
  });
  $('searchInput').addEventListener('click', function () {
    if (S.mode !== 'mcom' || !$('suggestBox').hidden) return;
    var inp = $('searchInput');
    var q = inp.value.trim();
    var exact = q && mcomMatches(q).some(function (m) { return m.score === 0; });
    if (exact && typeof inp.select === 'function') { try { inp.select(); } catch (e) {} }
    renderSuggest(mcomSuggestItems(exact ? '' : q));
  });

  // suggestion chips inside the chart error/loading overlay
  $('chartMsg').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-sym]') : null;
    if (b) loadSymbol(b.getAttribute('data-mode') || S.mode, b.getAttribute('data-sym'));
  });

  // chart controls
  $$('#ctSeg button').forEach(function (b) {
    b.addEventListener('click', function () {
      S.chartType = b.getAttribute('data-ct');
      $$('#ctSeg button').forEach(function (x) { x.classList.toggle('on', x === b); });
      drawChart();
    });
  });
  $$('#viewSeg button').forEach(function (b) {
    b.addEventListener('click', function () {
      S.viewCount = +b.getAttribute('data-view'); S.viewEnd = -1;
      $$('#viewSeg button').forEach(function (x) { x.classList.toggle('on', x === b); });
      drawChart();
    });
  });
  function paintLegend() {
    var map = { sma: 'tgSMA', ema: 'tgEMA', bb: 'tgBB', vwap: 'tgVWAP', levels: 'tgLevels' };
    $$('.chartlegend [data-lg]').forEach(function (el) {
      var cb = $(map[el.getAttribute('data-lg')]);
      el.style.display = (!cb || cb.checked) ? '' : 'none';
    });
  }
  ['tgSMA', 'tgEMA', 'tgBB', 'tgVWAP', 'tgLevels'].forEach(function (id) {
    var el = $(id); if (!el) return;
    var savedTg = storage('mp_tg_' + id, null);
    if (savedTg != null) el.checked = !!savedTg;
    el.addEventListener('change', function () { save('mp_tg_' + id, el.checked); paintLegend(); drawChart(); });
  });
  paintLegend();
  // pivot method switcher + level alert bells
  $$('#pivotSeg button').forEach(function (b) {
    b.addEventListener('click', function () { S.pivotMethod = b.getAttribute('data-pm'); save('mp_pivotMethod', S.pivotMethod); renderLevels(); });
  });
  var lvPane = $('pane-levels');
  if (lvPane) lvPane.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('[data-alert]') : null;
    if (!btn || !S.candles.length) return;
    var level = parseFloat(btn.getAttribute('data-alert'));
    var side = btn.getAttribute('data-side') || 'above';
    if (!isFinite(level) || level <= 0) return;
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(function () {});
    if (!addPriceAlert(S.mode, S.symbol, side, level)) { toast('Alert already set at ' + fmtPrice(level, S.meta.currency || '')); return; }
    toast('🔔 Alert set: ' + S.symbol + ' ' + side + ' ' + fmtPrice(level, S.meta.currency || ''));
  });
  bindChart();
  if (window.ResizeObserver) new ResizeObserver(function () { drawChart(); }).observe($('chartWrap'));
  window.addEventListener('resize', drawChart);

  // refresh / pause
  $('refreshBtn').addEventListener('click', function () { loadSymbol(S.mode, S.symbol, S.tf, true); refreshWatchPrices(); toast('Refreshing ' + S.symbol + '…'); });
  document.addEventListener('click', function (ev) {
    var pb = ev.target.closest ? ev.target.closest('[data-mp-pos]') : null;
    if (pb) {
      var act = pb.getAttribute('data-mp-pos');
      if (act === 'clear') { setPosition(null); toast('Position tracking stopped.'); renderIntradayCard(); return; }
      var plan = S.tradePlan && S.tradePlan.main, px = S.meta && S.meta.price;
      if (!plan || !px) return;
      var tickAge = S.lastTickAt ? Math.max(0, Math.floor((Date.now() - S.lastTickAt) / 1000)) : 9999;
      if (S.paused || tickAge > 25) { toast('⚠️ Price is ' + (S.paused ? 'paused' : tickAge + 's old') + ' — resume / wait for a fresh tick before marking entry.'); return; }
      var existing = getPosition();
      if (existing && (existing.mode !== S.mode || existing.symbol !== S.symbol || existing.dir !== (act === 'buy' ? 1 : -1))) {
        if (!window.confirm('You are already tracking ' + (existing.dir > 0 ? 'BUY' : 'SHORT') + ' ' + existing.symbol + '. Replace it with this entry?')) return;
      }
      var d = act === 'buy' ? 1 : -1;
      var riskD = Math.abs(plan.trigger - plan.stop) || px * 0.005;
      setPosition({ mode: S.mode, symbol: S.symbol, tf: S.tf, dir: d, entry: px, stop: px - d * riskD,
        target1: px + d * riskD * 1.5, target2: px + d * riskD * 2, at: Date.now(), peak: 0, fired: {}, cur: (S.meta && S.meta.currency) || '' });
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(function () {});
      beep(); toast('✅ Entry marked — you will get a big alert at target, stop, or signal flip.');
      renderIntradayCard(); return;
    }
    var tb = ev.target.closest ? ev.target.closest('[data-mp-test]') : null;
    if (tb) {
      // Immediate visible feedback first, then ask permission and report the
      // result — previously the prompt raced the alert and the button looked silent.
      toast('🔔 Testing alert…');
      var showTest = function (perm) {
        var note = perm === 'granted' ? 'Browser notifications are ON.'
          : perm === 'denied' ? 'Browser notifications are BLOCKED in site settings — the on-screen banner and sound will still work.'
          : 'Browser notifications are not enabled — the on-screen banner and sound will still work.';
        exitAlert('🔔 Test alert — exit alerts will look like this on screen. ' + note, true);
        if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) {} }
      };
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission().then(showTest).catch(function () { showTest(Notification.permission); });
      } else showTest(('Notification' in window) ? Notification.permission : 'unsupported');
      return;
    }
    var b = ev.target.closest ? ev.target.closest('[data-mp-alert]') : null;
    if (!b) return;
    var level = parseFloat(b.getAttribute('data-mp-alert')), side = b.getAttribute('data-mp-side') || 'above';
    if (!isFinite(level) || level <= 0) return;
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(function () {});
    if (!addPriceAlert(S.mode, S.symbol, side, level)) { toast('Alert already set at ' + fmtPrice(level, S.meta.currency || '')); return; }
    toast('🔔 Alert set: ' + S.symbol + ' ' + side + ' ' + fmtPrice(level, S.meta.currency || ''));
  });
  $('pauseBtn').addEventListener('click', function () {
    S.paused = !S.paused;
    $('pauseBtn').textContent = S.paused ? '▶ Resume' : '⏸ Pause';
    var spb = $('simplePause'); if (spb) { spb.textContent = S.paused ? '▶ Resume live' : '⏸ Pause'; spb.setAttribute('aria-pressed', String(S.paused)); }
    $('liveDot').parentNode.classList.toggle('paused', S.paused);
    $('liveTxt').textContent = S.paused ? 'PAUSED' : 'CHECKING…'; // resume: LIVE only after fresh tick
    if (S.paused) { if (S._liveRecomputeTimer) { clearTimeout(S._liveRecomputeTimer); S._liveRecomputeTimer = null; } }
    else syncLiveQuote(); // resume: paint the freshest tick straight away
  });

  // sub-tabs
  $$('#subTabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('#subTabs button').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
      ['patterns', 'levels', 'backtest', 'risk', 'compare', 'picks', 'news', 'plan', 'tm', 'checklist'].forEach(function (p) { $('pane-' + p).hidden = p !== b.getAttribute('data-pane'); });
      if (b.getAttribute('data-pane') === 'levels') renderLevels();
      if (b.getAttribute('data-pane') === 'compare') renderCompare();
      if (b.getAttribute('data-pane') === 'picks') openPicks();
      if (b.getAttribute('data-pane') === 'plan') { if (!$('plEntry').value) autoPlan(); else recalcPlan(); }
      if (b.getAttribute('data-pane') === 'tm' && !$('tmEntry').value) tmUsePlan();
      if (b.getAttribute('data-pane') === 'checklist') renderInvestorChecklist();
    });
  });
  // investor checklist ticks (saved per symbol in this browser)
  var ckManualEl = $('ckManual');
  if (ckManualEl) ckManualEl.addEventListener('change', function (ev) {
    var cb = ev.target;
    if (!cb || !cb.getAttribute || cb.getAttribute('data-ck') == null) return;
    var sym = S.symbol || '';
    if (!S.checklist || typeof S.checklist !== 'object') S.checklist = {};
    if (!S.checklist[sym]) S.checklist[sym] = {};
    if (cb.checked) S.checklist[sym][cb.getAttribute('data-ck')] = true;
    else delete S.checklist[sym][cb.getAttribute('data-ck')];
    save('mp_checklist1', S.checklist);
    var row = cb.closest ? cb.closest('.ckmanual') : null;
    if (row) row.classList.toggle('done', !!cb.checked);
    renderInvestorChecklist();
  });
  var ckResetEl = $('ckReset');
  if (ckResetEl) ckResetEl.addEventListener('click', function () {
    var sym = S.symbol || '';
    if (S.checklist && typeof S.checklist === 'object') delete S.checklist[sym];
    save('mp_checklist1', S.checklist || {});
    renderInvestorChecklist(true);
    toast('Checklist ticks cleared for ' + sym);
  });

  // risk calculator (manual entry/stop/direction/currency must not be overwritten by live ticks)
  ['rkAcc', 'rkRisk', 'rkEntry', 'rkStop', 'rkCur', 'rkDir'].forEach(function (id) { $(id).addEventListener('input', calcRisk); $(id).addEventListener('change', calcRisk); });
  ['rkEntry', 'rkStop', 'rkDir'].forEach(function (id) {
    $(id).addEventListener('input', function () { S._riskManual = true; });
    $(id).addEventListener('change', function () { S._riskManual = true; });
  });
  $('rkCur').addEventListener('change', function () { S._rkCurManual = true; });

  // entry & exit plan (manual edits must not be overwritten by 10s/15s re-evaluation)
  $('plAuto').addEventListener('click', autoPlan);
  ['plDir', 'plEntry', 'plStop', 'plTarget'].forEach(function (id) {
    $(id).addEventListener('input', function () { S._planManual = true; recalcPlan(); });
    $(id).addEventListener('change', function () { S._planManual = true; recalcPlan(); });
  });

  // time machine
  $('tmFromPlan').addEventListener('click', tmUsePlan);
  $('tmRun').addEventListener('click', runTimeMachine);

  // backtest
  $('btRun').addEventListener('click', function () {
    if (!S.candles.length) { toast('Load a symbol first'); return; }
    renderBacktest();
  });

  // compare
  function addCompare() {
    var raw = $('cmpInput').value.trim(); if (!raw) return;
    if (S.compare.length >= 3) { toast('Compare holds up to 3 symbols'); return; }
    var isCrypto = /USDT$/i.test(raw) || CRYPTO_POPULAR.some(function (x) { return x[0].replace('USDT', '') === raw.toUpperCase(); });
    var mode = isCrypto ? 'crypto' : 'stock';
    var sym = isCrypto ? raw.toUpperCase().replace(/USDT$/, '') + 'USDT' : raw.toUpperCase();
    if (S.compare.some(function (c) { return c.symbol === sym; })) { toast(sym + ' already in compare'); return; }
    toast('Loading ' + sym + '…');
    loadCandles(mode, sym, '1d', { background: true }).then(function (d) {
      S.compare.push({ mode: mode, symbol: sym, meta: d.meta, candles: d.candles.slice(-120) });
      $('cmpInput').value = '';
      renderCompare();
    }).catch(function () { toast('Could not load ' + sym); });
  }
  $('cmpAdd').addEventListener('click', addCompare);
  $('cmpInput').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') addCompare(); });
  $('cmpClear').addEventListener('click', function () { S.compare = []; renderCompare(); });

  // watchlist
  $('wlAdd').addEventListener('click', function () {
    var qty = parseFloat($('wlQty').value) || 0, buy = parseFloat($('wlBuy').value) || 0;
    var found = S.watch.filter(function (w) { return w.symbol === S.symbol && w.mode === S.mode; })[0];
    if (found) { found.qty = qty; found.buyPrice = buy; }
    else S.watch.push({ mode: S.mode, symbol: S.symbol, qty: qty, buyPrice: buy });
    saveWatch(); renderWatch(); refreshWatchPrices();
    toast(S.symbol + ' added to watchlist');
  });
  renderWatch();

  // alerts
  $('alAdd').addEventListener('click', function () {
    var price = parseFloat($('alPrice').value);
    if (!price || price <= 0) { toast('Enter an alert price'); return; }
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(function () {});
    if (!addPriceAlert(S.mode, S.symbol, $('alSide').value, price)) { toast('Alert already set at ' + price); return; }
    toast('Alert set: ' + S.symbol + ' ' + $('alSide').value + ' ' + price);
    $('alPrice').value = '';
  });
  renderAlerts();
  startPositionWatcher();

  // board
  $$('#boardSeg button').forEach(function (b) { b.addEventListener('click', function () { loadBoard(b.getAttribute('data-board')); }); });

  // header buttons
  $('themeBtn').addEventListener('click', function () { applyTheme(S.settings.theme === 'light' ? 'dark' : 'light'); });
  $('fgChip').addEventListener('click', loadFG);
  function applySimpleMode() {
    document.body.classList.toggle('simple-on', !!S.simpleView);
    if (!S.simpleView) document.body.classList.remove('show-full');
    var btn = $('simpleBtn');
    btn.classList.toggle('active', !!S.simpleView);
    btn.setAttribute('aria-pressed', String(!!S.simpleView));
    btn.textContent = S.simpleView ? '✓ Simple view ON' : '📊 Simple view';
    var ft = $('fullToggle');
    if (ft) {
      ft.hidden = !S.simpleView;
      var full = document.body.classList.contains('show-full');
      ft.textContent = full ? 'Hide chart & full analysis ↑' : 'Show chart & full analysis ↓';
      ft.setAttribute('aria-expanded', String(full));
    }
    renderSimpleView();
  }
  $('simpleBtn').addEventListener('click', function () {
    S.simpleView = !S.simpleView;
    save('mp_simpleView2', S.simpleView);
    applySimpleMode();
    toast(S.simpleView ? 'Simple view ON — one clear decision at the top' : 'Full view — all analysis blocks shown');
  });
  if ($('fullToggle')) $('fullToggle').addEventListener('click', function () {
    document.body.classList.toggle('show-full');
    applySimpleMode();
    if (document.body.classList.contains('show-full')) { try { drawChart(); } catch (e) {} }
  });
  applySimpleMode();
  // plain-English help, bigger text, first-visit strip (normal-human personas)
  var lastFocus = null;
  function openModal(id, focusId) {
    lastFocus = document.activeElement;
    $(id).hidden = false;
    var f = $(focusId); if (f) f.focus();
  }
  function closeModal(id) {
    $(id).hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  if ($('helpBtn')) $('helpBtn').addEventListener('click', function () { openModal('helpModal', 'closeHelp'); });
  if ($('closeHelp')) $('closeHelp').addEventListener('click', function () { closeModal('helpModal'); });
  if ($('helpModal')) $('helpModal').addEventListener('click', function (ev) { if (ev.target === $('helpModal')) closeModal('helpModal'); });
  var bigText = storage('mp_bigText', false);
  function applyBigText() { document.body.classList.toggle('bigtext', !!bigText); if ($('bigTextBtn')) $('bigTextBtn').setAttribute('aria-pressed', String(!!bigText)); }
  if ($('bigTextBtn')) $('bigTextBtn').addEventListener('click', function () { bigText = !bigText; save('mp_bigText', bigText); applyBigText(); toast(bigText ? 'Bigger text ON' : 'Bigger text OFF'); });
  applyBigText();
  if ($('firstHelp') && !storage('mp_firstHelpSeen', false)) $('firstHelp').hidden = false;
  if ($('firstHelpClose')) $('firstHelpClose').addEventListener('click', function () { $('firstHelp').hidden = true; save('mp_firstHelpSeen', true); });
  $('settingsBtn').addEventListener('click', function () {
    $('brandInput').value = S.settings.brand; $('proxyInput').value = S.settings.proxy; $('refreshSel').value = String(S.settings.refresh);
    if (typeof paintSettingsControls === 'function') paintSettingsControls();
    openModal('settingsModal', 'closeSettings');
  });
  $('closeSettings').addEventListener('click', function () { closeModal('settingsModal'); });
  $('settingsModal').addEventListener('click', function (ev) { if (ev.target === $('settingsModal')) closeModal('settingsModal'); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { if ($('helpModal') && !$('helpModal').hidden) closeModal('helpModal'); if ($('settingsModal') && !$('settingsModal').hidden) closeModal('settingsModal'); } });
  $('saveSettings').addEventListener('click', function () {
    S.settings.brand = $('brandInput').value.trim().slice(0, 60) || 'MarketPulse';
    var proxyVal = $('proxyInput').value.trim();
    if (proxyVal && !/^https:\/\//i.test(proxyVal)) { toast('Proxy URL must start with https:// — not saved'); return; }
    S.settings.proxy = proxyVal.slice(0, 300);
    S.settings.refresh = +$('refreshSel').value;
    save('mp_brand', S.settings.brand); save('mp_proxy', S.settings.proxy); save('mp_refresh4', S.settings.refresh);
    applyBrand(); $('settingsModal').hidden = true;
    startPolling();
    toast('Settings saved');
  });

  /* Simple quick controls: popular symbols, chart time, copy plan,
     test alert, pause — most-needed actions without scrolling. */
  $$('[data-quick-sym]').forEach(function (b) {
    b.addEventListener('click', function () {
      var parts = b.getAttribute('data-quick-sym').split('|');
      loadSymbol(parts[0], parts[1]);
      var sp = $('simplePanel'); if (sp) sp.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  $$('[data-quick-tf]').forEach(function (b) {
    b.addEventListener('click', function () { loadSymbol(S.mode, S.symbol, b.getAttribute('data-quick-tf')); });
  });
  if ($('simplePause')) $('simplePause').addEventListener('click', function () { $('pauseBtn').click(); });
  if ($('simpleTestAlert')) $('simpleTestAlert').addEventListener('click', function () {
    toast('🔔 Testing alert…');
    var showTest = function (perm) {
      var note = perm === 'granted' ? 'Browser notifications are ON.'
        : perm === 'denied' ? 'Browser notifications are BLOCKED in site settings — the on-screen banner and sound will still work.'
        : 'Browser notifications are not enabled — the on-screen banner and sound will still work.';
      exitAlert('🔔 Test alert — exit alerts will look like this on screen. ' + note, true);
      if (navigator.vibrate) { try { navigator.vibrate(120); } catch (e) {} }
    };
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(showTest).catch(function () { showTest(Notification.permission); });
    } else showTest(('Notification' in window) ? Notification.permission : 'unsupported');
  });
  if ($('simpleCopyPlan')) $('simpleCopyPlan').addEventListener('click', function () {
    var txt = planCopyText({
      symbol: ($('simpleSym') || {}).textContent || S.symbol,
      price: ($('simplePrice') || {}).textContent || '',
      verdict: ($('simpleSignalText') || {}).textContent || '',
      entry: ($('simpleEntry') || {}).textContent || '',
      stop: ($('simpleStop') || {}).textContent || '',
      target: ($('simpleTarget') || {}).textContent || '',
      next: ($('simpleNext') || {}).textContent || ''
    });
    function done() { toast('Plan copied — paste it anywhere'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(function () { toast(txt); });
    } else toast(txt);
  });

  /* Real user controls inside Settings (mirrors header toggles). */
  function paintSettingsControls() {
    var light = S.settings.theme === 'light';
    var soundOn = storage('mp_sound', true) !== false;
    if ($('setTheme')) { $('setTheme').textContent = light ? '☀️ Light mode ON' : '🌙 Dark mode ON'; $('setTheme').setAttribute('aria-pressed', String(light)); }
    if ($('setSound')) { $('setSound').textContent = soundOn ? '🔊 Alert sound ON' : '🔇 Alert sound OFF'; $('setSound').setAttribute('aria-pressed', String(soundOn)); }
    if ($('setBigText')) { $('setBigText').textContent = bigText ? 'A+ Bigger text ON' : 'A+ Bigger text OFF'; $('setBigText').setAttribute('aria-pressed', String(!!bigText)); }
    if ($('setSimple')) { $('setSimple').textContent = S.simpleView ? '✓ Simple view ON' : '📊 Simple view OFF'; $('setSimple').setAttribute('aria-pressed', String(!!S.simpleView)); }
    if ($('notifStatus')) {
      var perm = ('Notification' in window) ? Notification.permission : 'unsupported';
      $('notifStatus').textContent = perm === 'granted'
        ? 'Browser notifications: ON. Exit alerts show on screen with sound while this tab is open.'
        : perm === 'denied'
          ? 'Browser notifications: BLOCKED in site settings. Exit alerts still show on screen with sound while this tab is open.'
          : 'Browser notifications: not enabled yet — set a price alert or tap Test exit alert to allow. On-screen banner + sound work while this tab is open.';
    }
  }
  if ($('setTheme')) $('setTheme').addEventListener('click', function () { applyTheme(S.settings.theme === 'light' ? 'dark' : 'light'); paintSettingsControls(); });
  if ($('setSound')) $('setSound').addEventListener('click', function () { $('soundBtn').click(); paintSettingsControls(); });
  if ($('setBigText')) $('setBigText').addEventListener('click', function () { $('bigTextBtn').click(); paintSettingsControls(); });
  if ($('setSimple')) $('setSimple').addEventListener('click', function () { $('simpleBtn').click(); paintSettingsControls(); });
  if ($('setResetView')) $('setResetView').addEventListener('click', function () {
    applyTheme('dark');
    if (storage('mp_sound', true) === false) $('soundBtn').click();
    if (bigText) $('bigTextBtn').click();
    if (!S.simpleView) $('simpleBtn').click();
    paintSettingsControls(); toast('View settings reset — dark mode, sound on, simple view on');
  });
  paintSettingsControls();

  // progress bar on scroll (subtle)
  window.addEventListener('scroll', function () {
    var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
    $('fx-prog').style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%';
    try { updateDecisionStrip(); } catch (e) {}
  }, { passive: true });

  // clocks + initial loads
  tickClocks();
  // Align to the wall-clock second boundary (setInterval drifts and the
  // India clock visibly skipped/lagged seconds): each tick re-arms for the
  // next exact second.
  (function armClock() { setTimeout(function () { tickClocks(); armClock(); }, 1000 - (Date.now() % 1000) + 5); })();
  loadFG(); setInterval(loadFG, 60000);
  loadUsdInr();
  setModeUI();
  loadSymbol(S.mode, S.symbol, S.tf);
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1600); };
  idle(function () { loadBoard('gainers'); });
  setInterval(refreshTape, 15000);
  setTimeout(refreshWatchPrices, 2500);
  setInterval(refreshWatchPrices, 60000);
}

/* expose pure helpers for testing / reuse */
window.MP = {
  sma: smaSeries, ema: emaSeries, rsi: rsiSeries, macd: macdSeries,
  stoch: stochSeries, bollinger: bollingerSeries, atr: atrSeries,
  vwap: vwapSeries, obv: obvSeries, adx: adxSeries,
  indicators: computeIndicators, patterns: detectPatterns, recentCandles: analyzeRecentCandles, formingCandle: describeFormingCandle, fmtSecDateTime: fmtSecDateTime, fmtHms: fmtHms, fmtIstHms: fmtIstHms,
  LIVE_CACHE_MS: LIVE_CACHE_MS,
  pivots: pivots, swingLevels: swingLevels, score: scoreAll,
  cprPivots: cprPivots, camarillaPivots: camarillaPivots, fibPivots: fibPivots,
  roundStep: roundStep, roundNumberLevels: roundNumberLevels, buildConfluence: buildConfluence,
  aggregatePeriods: aggregatePeriods, previousDayFromDaily: previousDayFromDaily, previousPeriodFromDaily: previousPeriodFromDaily,
  isIndianSymbol: isIndianSymbol, istDayKey: istDayKey, fullSessionView: fullSessionView, sessionPhase: sessionPhase, sessionCoverageText: sessionCoverageText, INDEX_ALIASES: INDEX_ALIASES,
  normalizeTf: normalizeTf, parseYahoo: parseYahoo, fmtPriceTxt: fmtPriceTxt, chances: computeChances, suggestions: makeSuggestions,
  aiModel: trainAiModel, getAiModel: getAiModel, aiFeatures: aiFeatureAt, aiFeatureNames: AI_FEATURE_NAMES, aiHasEdge: aiHasEdge, aiGateProb: aiGateProb, tradePlan: buildTradePlan, pricePrediction: pricePrediction, predictCandleAt: predictCandleAt,
  aiMemoryAdjust: aiMemoryAdjust, aiMemoryPlainText: aiMemoryPlainText, aiMemoryKeyFor: aiMemoryKeyFor, collectResolvedAiRecords: collectResolvedAiRecords, aiRegimeAt: aiRegimeAt, workerPatternAt: workerPatternAt, workerRegimeAt: workerRegimeAt, normalizeSymbol: normalizeSymbol, bybitTicker: bybitTicker, bybitAllTickers: bybitAllTickers, liveTakeOk: liveTakeOk, renderVerdict: renderVerdict,
  aiPlain: { labels: AI_FEATURE_LABELS, drivers: aiDriverList, direction: aiPlainDirection, reliability: aiPlainReliability, agreement: aiAgreement, momentumRead: aiMomentumRead, momentumShort: aiMomentumShort },
  kCandleStats: kCandleStats, simulateHold: simulateHold, monteCarlo: monteCarlo,
  cryptoSuggestions: cryptoSuggestions, stockSuggestions: stockSuggestions,
  mcomSuggestions: mcomSuggestions, mcomSuggestItems: mcomSuggestItems, mcxCrossItems: mcxCrossItems, mcomName: mcomName,
  investorChecklist: investorChecklist, investorManualChecks: INVESTOR_MANUAL_CHECKS,
  MCX_UNIVERSE: MCX_UNIVERSE, MCX_ALIASES: MCX_ALIASES,
  MCX_CONVERSION: MCX_CONVERSION, mcomInr: mcomInr, applyMcomUnits: applyMcomUnits,
  MCX_TV: MCX_TV, fetchMcomQuote: fetchMcomQuote, anchorMcomToTv: anchorMcomToTv,
  patchLiveEdge: patchLiveEdge, raceFirst: raceFirst, tfMsFor: tfMsFor,
  resolveStockLocal: resolveStockLocal, resolveCoin: resolveCoinSymbolBase, findPair: findBinancePair,
  backtest: runBacktest, resample: resample, state: S,
  fetchFastest: fetchFastest, matchApply: matchApply, lastClose: lastClose,
  intradayDecision: intradayDecision, hitRateLine: hitRateLine, whatIfText: whatIfText, simpleNextAction: simpleNextAction, simpleFreshText: simpleFreshText, planCopyText: planCopyText, currencyTotals: currencyTotals, simpleSourceText: simpleSourceText, isTransientLoadError: isTransientLoadError, mcxSessionOpen: mcxSessionOpen, marketSessionOpen: marketSessionOpen, freshnessBucket: freshnessBucket, loadSymbol: loadSymbol, alertPriority: alertPriority, maybeRenderIntradayCard: maybeRenderIntradayCard,
  checkPosition: checkPosition, getPosition: getPosition, setPosition: setPosition, exitAlert: exitAlert, checkAlerts: checkAlerts, watcherTargets: watcherTargets, runPositionWatcher: runPositionWatcher, fetchQuoteFor: fetchQuoteFor,
  wsConnect: wsConnect, wsDisconnect: wsDisconnect, WS: WS, wsTick: wsTick, applyLiveTick: applyLiveTick, syncLiveQuote: syncLiveQuote, loadCandles: loadCandles, verdictTakeAllowed: verdictTakeAllowed, optionsSymbolFor: optionsSymbolFor, optionsNudgePp: optionsNudgePp, applyOptionsNudge: applyOptionsNudge, activeOptionsEod: activeOptionsEod, refreshOptionsEod: refreshOptionsEod, canonicalDeepLink: canonicalDeepLink, addPriceAlert: addPriceAlert, cachedBinanceKlines: cachedBinanceKlines, updateDecisionStrip: updateDecisionStrip,
  tvStockQuote: tvStockQuote, tvTickerFor: tvTickerFor, marketBadgeText: marketBadgeText, fmtPrice: fmtPrice, STOCK_UNIVERSE: STOCK_UNIVERSE, RENAMED_TICKERS: RENAMED_TICKERS, TV_INDEX_MAP: TV_INDEX_MAP, yahooQuote: yahooQuote, yahooQuoteFromResult: yahooQuoteFromResult, yahooPrevClose: yahooPrevClose
};
if (typeof document !== 'undefined' && document.getElementById('chartCanvas')) init();
})();
