/* MarketPulse Pro — data sources & cross-check (free, legal routes only).
 * Main market websites are listed with how each may be used:
 * live public feed / official EOD file / link-or-widget only / broker API
 * with the user's own account. Sites whose terms forbid data extraction
 * (Moneycontrol, TradingView data) are linked out or shown through the
 * official free widget — never scraped. No invented numbers: the AI hit
 * rate and pattern hit rates below come from the background Worker's own
 * resolved-outcome memory, and a failed fetch shows "not available". */
(function () {
  "use strict";
  var WORKER = "https://marketpulse-background-learning.nsrrocks.workers.dev/health";
  var SOURCES = [
    ["Live data scanned (public APIs, no key)", [
      ["Yahoo Finance", "NSE / BSE / MCX / global candles"],
      ["Binance", "Crypto candles + futures funding / open interest"],
      ["Bybit", "Crypto ticks + linear funding / open interest"],
      ["Kraken · Coinbase · OKX · KuCoin", "BTC price cross-checked across 4 exchanges — spread shows stress"],
      ["CoinGecko", "Crypto market cap + BTC dominance"],
      ["Alternative.me", "Crypto Fear & Greed"],
      ["mempool.space", "Bitcoin network fees / congestion"],
      ["FRED (US Fed)", "US 10Y yield, VIX, dollar index"],
      ["Frankfurter / ECB rates", "USD/INR reference FX"],
      ["Open-Meteo", "Weather context (agri / MCX backdrop)"],
      ["US Treasury FiscalData", "Treasury average interest rates"],
      ["GDELT", "Discovers which news websites are reporting on Nifty/markets (domains only)"],
      ["Federal Reserve RSS", "Official press-release headlines"]
    ]],
    ["Main exchanges where trading happens", [
      ["NSE India · BSE India · MCX · NCDEX", "Official free EOD bhavcopy scanned (NSE close + delivery %); Nifty/BankNifty PCR, max pain and OI walls from the official F&O bhavcopy EOD file (previous session, not live intraday chain — live chain needs your broker API account); live feed is licensed"],
      ["NYSE · Nasdaq · CME Group", "US equities/futures — live data licensed, link cross-check"],
      ["LSE · Euronext · Deutsche Boerse", "UK/Europe — live data licensed, link cross-check"],
      ["HKEX · SGX · JPX · KRX", "Asia — live data licensed, link cross-check (SGX trades Nifty futures)"],
      ["ASX · TSX · Saudi Exchange · DFM/ADX", "Australia/Canada/Gulf — link cross-check"]
    ]],
    ["Link / official widget only (no data API — never scraped)", [
      ["Google Finance", "No public data API — use the Google Finance button above to cross-check"],
      ["Moneycontrol", "Terms forbid data reuse — open the site to cross-check"],
      ["TradingView", "Free Technical Analysis widget below; data extraction not allowed"],
      ["Groww · Investing.com · Reuters · Bloomberg", "Link cross-check only"]
    ]],
    ["Broker / data API (your own account or key)", [
      ["Upstox / Angel One / Fyers", "Free live + historical data with own account and daily token"],
      ["Zerodha Kite Connect", "Market data \u20b9500/month per app"],
      ["DhanHQ", "Data API \u20b9499/month"],
      ["Alpha Vantage · Twelve Data · Polygon.io · Tiingo · FMP", "API with your own key"]
    ]],
    ["Auto-discovery (AI probes these itself, hourly)", [
      ["HTX · MEXC · Bitfinex · Gemini · Crypto.com public APIs", "Probed for health; promoted to the scan only when proven"],
      ["ECB Data · World Bank · BLS · SEC EDGAR · IMF", "Official macro/filings APIs probed"],
      ["RBI · SEBI · PIB · ECB RSS · CoinDesk RSS", "Official/news feeds probed — headlines only, articles never copied"]
    ]]
  ];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function params() {
    try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(""); }
  }
  function tvSymbol(symbol, type) {
    var map = {
      "^NSEI": "NSE:NIFTY", "^NIFTYBANK": "NSE:BANKNIFTY", "^NSEBANK": "NSE:BANKNIFTY",
      "GC=F": "MCX:GOLD1!", "SI=F": "MCX:SILVER1!", "CL=F": "MCX:CRUDEOIL1!", "NG=F": "MCX:NATURALGAS1!"
    };
    if (map[symbol]) return map[symbol];
    if (type === "crypto") return /^[A-Z0-9]{5,20}$/.test(symbol) ? "BINANCE:" + symbol : null;
    if (/\.NS$/.test(symbol)) return "NSE:" + symbol.replace(/\.NS$/, "");
    if (/\.BO$/.test(symbol)) return "BSE:" + symbol.replace(/\.BO$/, "");
    if (/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) return "NASDAQ:" + symbol;
    return null;
  }
  function plainSymbol(symbol) {
    return symbol.replace(/^\^/, "").replace(/\.(NS|BO)$/, "").replace(/=F$/, "");
  }

  var builtFor = "";
  function build() {
    var main = document.querySelector("main") || document.body;
    if (!main) return;
    var existing = document.getElementById("mpSources");
    var wasOpen = existing && existing.open;
    if (existing) existing.remove();
    var p = params();
    var symbol = (p.get("symbol") || "BTCUSDT").toUpperCase();
    var type = p.get("type") || "crypto";
    try { if (window.MP && MP.state && MP.state.symbol) { symbol = String(MP.state.symbol).toUpperCase(); type = MP.state.mode || type; } } catch (e) {}
    var tv = tvSymbol(symbol, type);
    var plain = plainSymbol(symbol);
    builtFor = symbol + "|" + type;

    var html = "";
    html += '<details id="mpSources" style="margin:14px 0;border:1px solid var(--border,#333);border-radius:12px;padding:10px 14px">';
    html += '<summary style="cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center">🌐 Data sources &amp; cross-check — where the AI reads from</summary>';
    html += '<div id="mpHitRate" style="margin:8px 0;font-size:14px">AI learning hit rate: loading…</div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0">';
    html += '<a target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;text-decoration:none" href="https://www.nseindia.com/get-quotes/equity?symbol=' + encodeURIComponent(plain) + '">Check on NSE ↗</a>';
    html += '<a target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;text-decoration:none" href="https://www.moneycontrol.com/india/stockpricequote/' + encodeURIComponent(plain.toLowerCase()) + '">Check on Moneycontrol ↗</a>';
    var gfMap = { "^NSEI": "NIFTY_50:INDEXNSE", "^NIFTYBANK": "NIFTY_BANK:INDEXNSE", "^NSEBANK": "NIFTY_BANK:INDEXNSE", "BTCUSDT": "BTC-USD", "ETHUSDT": "ETH-USD" };
    var gf = gfMap[symbol] || (/\.NS$/.test(symbol) ? plain + ":NSE" : /\.BO$/.test(symbol) ? plain + ":BOM" : null);
    var gfUrl = gf ? "https://www.google.com/finance/quote/" + encodeURIComponent(gf)
                   : "https://www.google.com/finance/search?q=" + encodeURIComponent(plain);
    html += '<a target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;text-decoration:none" href="' + gfUrl + '">Check on Google Finance ↗</a>';
    if (tv) {
      html += '<a target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;text-decoration:none" href="https://www.tradingview.com/symbols/' + encodeURIComponent(tv.replace(":", "-")) + '/">Check on TradingView ↗</a>';
      html += '<button id="mpTvBtn" type="button" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;background:none;color:inherit;cursor:pointer;min-height:44px">TradingView technical rating</button>';
    }
    html += "</div>";
    html += '<div id="mpTvWidget"></div>';
    SOURCES.forEach(function (group) {
      html += '<h4 style="margin:12px 0 4px">' + esc(group[0]) + "</h4><ul style=\"margin:0;padding-left:18px\">";
      group[1].forEach(function (s) {
        html += "<li><b>" + esc(s[0]) + "</b> — " + esc(s[1]) + "</li>";
      });
      html += "</ul>";
    });
    html += '<h4 style="margin:12px 0 4px">How the AI learns</h4><ol style="margin:0;padding-left:18px">' +
      "<li>Reads closed candles only — trend, momentum, RSI, VWAP/CPR, volatility, higher-timeframe trend.</li>" +
      "<li>Names the candlestick pattern (breakout, engulfing, hammer, doji…) and the regime (bull / bear / range).</li>" +
      "<li>Predicts next-candle direction as an honest % (capped 35–65%, never overconfident).</li>" +
      "<li>When the candle closes, scores itself — hit rate overall, per pattern and per regime.</li>" +
      "<li>Weak patterns lose weight; odds shrink toward 50% when accuracy drops. Learning runs every 5 minutes on the server, even with this page closed.</li>" +
      "<li>Every hour it auto-discovers sources: probes documented public APIs/RSS feeds for health and uses GDELT to see which news websites are reporting on the market. Only legal feeds are read — sites that forbid reuse are linked, never scraped.</li>" +
      " <li>Context (funding rate, Fear &amp; Greed, VIX, BTC dominance, cross-exchange spread) is bucketed and learned too: if crowded-long or extreme-fear setups historically rose less, odds get a small learned nudge (max 3 points, needs 12+ samples).</li>" +
      "<li><b>Fast learner:</b> model weights adapt online after every resolved candle (predict first, then learn from the outcome — no lookahead), pattern/regime biases are learned the same way, memory holds up to 1,200 resolved candles per symbol, each visit backfills up to 1,200, key symbols also learn the 1h timeframe from the same data, and context is rescanned about every 55 minutes.</li></ol>";
    html += '<p style="font-size:13px;opacity:.85;margin:10px 0 2px">Only free, legal routes are used. ' +
      "A site with no free data API is linked, not scraped, and no number is ever invented. " +
      "Broker-API data needs your own broker account and daily token, so it cannot be built into this public page.</p>";
    html += "</details>";

    var disc = main.querySelector(".disc");
    if (disc) disc.insertAdjacentHTML("beforebegin", html);
    else main.insertAdjacentHTML("beforeend", html);

    var btn = document.getElementById("mpTvBtn");
    if (btn && tv) {
      btn.addEventListener("click", function () {
        var box = document.getElementById("mpTvWidget");
        if (!box || box.dataset.loaded) return;
        box.dataset.loaded = "1";
        btn.disabled = true;
        btn.textContent = "Loading TradingView rating…";
        var wrap = document.createElement("div");
        wrap.className = "tradingview-widget-container";
        var inner = document.createElement("div");
        inner.className = "tradingview-widget-container__widget";
        wrap.appendChild(inner);
        var credit = document.createElement("div");
        credit.className = "tradingview-widget-copyright";
        credit.innerHTML = '<a href="https://www.tradingview.com/symbols/' + encodeURIComponent(tv.replace(":", "-")) +
          '/technicals/" rel="noopener nofollow" target="_blank">' + esc(plain) +
          ' technical analysis</a> by TradingView';
        wrap.appendChild(credit);
        var script = document.createElement("script");
        script.type = "text/javascript";
        script.src = "https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js";
        script.async = true;
        script.textContent = JSON.stringify({
          interval: "15m", width: "100%", isTransparent: false, height: 420,
          symbol: tv, showIntervalTabs: true, displayMode: "single",
          locale: "en", colorTheme: "dark"
        });
        wrap.appendChild(script);
        box.appendChild(wrap);
        btn.textContent = "TradingView technical rating (below)";
      });
    }
    if (wasOpen) { var det = document.getElementById("mpSources"); if (det) det.open = true; }
    loadHitRate();
  }
  // Cross-check links must follow in-page symbol switches, not the first URL.
  setInterval(function () {
    try {
      if (window.MP && MP.state && MP.state.symbol) {
        var now = String(MP.state.symbol).toUpperCase() + "|" + (MP.state.mode || "");
        if (builtFor && now !== builtFor) build();
      }
    } catch (e) {}
  }, 2000);

  function loadHitRate() {
    var el = document.getElementById("mpHitRate");
    if (!el || !window.fetch) return;
    fetch(WORKER, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var run = j && j.lastRun;
        if (!run || !Array.isArray(run.results)) {
          el.textContent = "AI learning hit rate: not available yet.";
          return;
        }
        var parts = [];
        var patAgg = {};
        run.results.forEach(function (r) {
          if (r.hitRate != null && r.total) {
            parts.push(r.symbol + " " + r.hitRate + "% (" + r.total + " candles)");
          }
          if (r.byPattern) {
            Object.keys(r.byPattern).forEach(function (k) {
              if (k === "unlabelled" || k === "none") return;
              if (!patAgg[k]) patAgg[k] = { n: 0, hits: 0 };
              patAgg[k].n += r.byPattern[k].n;
              patAgg[k].hits += r.byPattern[k].hits;
            });
          }
        });
        var pats = Object.keys(patAgg)
          .filter(function (k) { return patAgg[k].n >= 10; })
          .sort(function (a, b) { return patAgg[b].n - patAgg[a].n; })
          .slice(0, 6)
          .map(function (k) {
            return k + " " + Math.round((patAgg[k].hits / patAgg[k].n) * 100) + "% (" + patAgg[k].n + ")";
          });
        var ctx = run.context && run.context.sources;
        var ctxBits = [];
        if (ctx) {
          if (ctx.fearGreed && ctx.fearGreed.value != null) ctxBits.push("Fear & Greed " + ctx.fearGreed.value + " (" + ctx.fearGreed.label + ")");
          if (ctx.us10y && ctx.us10y.value != null) ctxBits.push("US 10Y " + ctx.us10y.value + "%");
          if (ctx.vix && ctx.vix.value != null) ctxBits.push("VIX " + ctx.vix.value);
          if (ctx.nseEod && ctx.nseEod.date) ctxBits.push("NSE official EOD " + ctx.nseEod.date);
          if (ctx.optionsEod && ctx.optionsEod.asOf && ctx.optionsEod.nifty) ctxBits.push("Nifty options EOD " + ctx.optionsEod.asOf + " PCR " + ctx.optionsEod.nifty.pcrOi + " max pain " + ctx.optionsEod.nifty.maxPain + " (previous session)");
          if (ctx.btcCrossExchange && ctx.btcCrossExchange.spreadPct != null) ctxBits.push("BTC spread across " + ctx.btcCrossExchange.exchanges + " exchanges " + ctx.btcCrossExchange.spreadPct + "%");
          var funding = (ctx.binanceFunding && ctx.binanceFunding.fundingRate != null) ? ctx.binanceFunding.fundingRate
            : (ctx.bybitLinear && ctx.bybitLinear.fundingRate != null) ? ctx.bybitLinear.fundingRate : null;
          if (funding != null) ctxBits.push("BTC funding " + (funding * 100).toFixed(3) + "%");
          if (ctx.coinGecko && ctx.coinGecko.btcDominance != null) ctxBits.push("BTC dominance " + ctx.coinGecko.btcDominance.toFixed(1) + "%");
          if (ctx.usdInr && ctx.usdInr.usdInr != null) ctxBits.push("USD/INR " + ctx.usdInr.usdInr);
          if (ctx.gdeltNews && ctx.gdeltNews.topDomains && ctx.gdeltNews.topDomains.length) ctxBits.push("News sites reporting: " + ctx.gdeltNews.topDomains.slice(0, 3).join(", "));
        }
        el.innerHTML =
          "<b>AI direction hit rate</b> (resolved past candles, background learning): " +
          esc(parts.length ? parts.join(" · ") : "building up") +
          (pats.length ? "<br><b>Pattern hit rates:</b> " + esc(pats.join(" · ")) : "") +
          (ctxBits.length ? "<br><b>Context scan:</b> " + esc(ctxBits.join(" · ")) : "") +
          (run.context && run.context.discovery ? "<br><b>Auto-discovery:</b> " + esc(run.context.discovery.healthy.length + " of " + run.context.discovery.probed.length + " probed public feeds healthy (" + run.context.discovery.candidatesTotal + " candidates)") : "") +
          (j.sourcesCount ? "<br><b>Sources registry:</b> " + esc(j.sourcesCount + " websites/exchanges/APIs with legal access routes") : "") +
          "<br><span style=\"opacity:.85\">Past hit rate is not a guarantee of the next candle.</span>";
      })
      .catch(function () {
        el.textContent = "AI learning hit rate: not available right now.";
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
