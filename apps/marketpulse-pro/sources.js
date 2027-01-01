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
    ["Live data scanned", [
      ["Yahoo Finance", "NSE / BSE / MCX / global candles"],
      ["Binance", "Crypto candles + live ticks (exchange public API)"],
      ["Bybit", "Crypto live tick fallback"],
      ["Alternative.me", "Crypto Fear & Greed"],
      ["FRED (US Fed)", "US 10Y yield, VIX, dollar index"]
    ]],
    ["Official exchange files (free EOD)", [
      ["NSE India", "Bhavcopy close + delivery % cross-check; no free live API"],
      ["BSE India", "EOD files; no free live API"],
      ["MCX", "EOD bhavcopy; live feed is licensed"]
    ]],
    ["Link / official widget only", [
      ["Moneycontrol", "Terms forbid data reuse — open the site to cross-check"],
      ["TradingView", "Free Technical Analysis widget below; data extraction not allowed"],
      ["Groww", "No public free market-data API"]
    ]],
    ["Broker API (your own account)", [
      ["Upstox / Angel One / Fyers", "Free live + historical data with own account and daily token"],
      ["Zerodha Kite Connect", "Market data ₹500/month per app"],
      ["DhanHQ", "Data API ₹499/month"]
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
    if (type === "crypto") return "BINANCE:" + symbol;
    if (/\.NS$/.test(symbol)) return "NSE:" + symbol.replace(/\.NS$/, "");
    if (/\.BO$/.test(symbol)) return "BSE:" + symbol.replace(/\.BO$/, "");
    if (/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) return "NASDAQ:" + symbol;
    return null;
  }
  function plainSymbol(symbol) {
    return symbol.replace(/^\^/, "").replace(/\.(NS|BO)$/, "").replace(/=F$/, "");
  }

  function build() {
    var main = document.querySelector("main") || document.body;
    if (!main || document.getElementById("mpSources")) return;
    var p = params();
    var symbol = (p.get("symbol") || "BTCUSDT").toUpperCase();
    var type = p.get("type") || "crypto";
    var tv = tvSymbol(symbol, type);
    var plain = plainSymbol(symbol);

    var html = "";
    html += '<details id="mpSources" style="margin:14px 0;border:1px solid var(--border,#333);border-radius:12px;padding:10px 14px">';
    html += '<summary style="cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center">🌐 Data sources &amp; cross-check — where the AI reads from</summary>';
    html += '<div id="mpHitRate" style="margin:8px 0;font-size:14px">AI learning hit rate: loading…</div>';
    html += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0">';
    html += '<a target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;text-decoration:none" href="https://www.nseindia.com/get-quotes/equity?symbol=' + encodeURIComponent(plain) + '">Check on NSE ↗</a>';
    html += '<a target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--border,#333);border-radius:999px;text-decoration:none" href="https://www.moneycontrol.com/india/stockpricequote/' + encodeURIComponent(plain.toLowerCase()) + '">Check on Moneycontrol ↗</a>';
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
      "<li>Weak patterns lose weight; odds shrink toward 50% when accuracy drops. Learning runs every 5 minutes on the server, even with this page closed.</li></ol>";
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
        credit.innerHTML = '<a href="https://www.tradingview.com/symbols/' + esc(tv.replace(":", "-")) +
          '/technicals/" rel="noopener nofollow" target="_blank">' + esc(plain) +
          ' technical analysis</a> by TradingView';
        wrap.appendChild(credit);
        var script = document.createElement("script");
        script.type = "text/javascript";
        script.src = "https://s3.tradingview.com/external-embedding/embed-widget-technical-analysis.js";
        script.async = true;
        script.innerHTML = JSON.stringify({
          interval: "15m", width: "100%", isTransparent: false, height: 420,
          symbol: tv, showIntervalTabs: true, displayMode: "single",
          locale: "en", colorTheme: "dark"
        });
        wrap.appendChild(script);
        box.appendChild(wrap);
        btn.textContent = "TradingView technical rating (below)";
      });
    }
    loadHitRate();
  }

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
        }
        el.innerHTML =
          "<b>AI direction hit rate</b> (resolved past candles, background learning): " +
          esc(parts.length ? parts.join(" · ") : "building up") +
          (pats.length ? "<br><b>Pattern hit rates:</b> " + esc(pats.join(" · ")) : "") +
          (ctxBits.length ? "<br><b>Context scan:</b> " + esc(ctxBits.join(" · ")) : "") +
          "<br><span style=\"opacity:.85\">Past hit rate is not a guarantee of the next candle.</span>";
      })
      .catch(function () {
        el.textContent = "AI learning hit rate: not available right now.";
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
