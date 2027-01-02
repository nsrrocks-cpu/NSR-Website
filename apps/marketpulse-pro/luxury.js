/* MarketPulse Private Desk strip — mirrors live app state, no fake numbers.
   Reads existing DOM (AI pill, price, Fear & Greed, clocks); updates 1s. */
(function () {
  "use strict";
  function txt(id) { var e = document.getElementById(id); return e ? (e.textContent || "").trim() : ""; }
  function firstPrice() {
    var ids = ["symPrice", "priceNow", "livePrice", "curPrice", "price"];
    for (var i = 0; i < ids.length; i++) { var t = txt(ids[i]); if (t && t !== "—" && /\d/.test(t)) return t; }
    var el = document.querySelector(".simpleprice,.price-now,[data-price]");
    if (el && /\d/.test(el.textContent || "")) return el.textContent.trim();
    return "—";
  }
  function symbol() {
    try { if (window.MP && MP.state && MP.state.symbol) return String(MP.state.symbol); } catch (e) {}
    var t = txt("symTitle") || txt("simpleSym");
    if (t && t !== "—") return t;
    var q = new URLSearchParams(location.search).get("symbol");
    return q || "BTCUSDT";
  }
  function scrollToText(re) {
    var els = document.querySelectorAll("section,h2,h3,details,summary");
    for (var i = 0; i < els.length; i++) {
      if (re.test(els[i].textContent || "")) { els[i].scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    }
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  }
  function build() {
    if (document.getElementById("luxDesk")) return;
    var main = document.querySelector("main.wrap") || document.querySelector("main");
    if (!main) return;
    var d = document.createElement("section");
    d.id = "luxDesk"; d.className = "luxdesk"; d.setAttribute("aria-label", "Private Desk overview");
    d.innerHTML =
      '<span class="lux-badge">Private Desk</span>' +
      '<div class="lux-eyebrow">MarketPulse · Private Desk Edition</div>' +
      '<div class="lux-title">Trade like capital<br>is watching.</div>' +
      '<div class="lux-sub">One command screen: live price, AI verdict, risk desk, journal and alerts — ' +
      'built for people who protect capital first and chase moves second.</div>' +
      '<div class="lux-grid">' +
        '<div class="lux-tile"><small id="luxSymLab">Live price</small><b id="luxPrice">—</b><span id="luxLive">connecting…</span></div>' +
        '<div class="lux-tile"><small>AI verdict</small><b id="luxAi">—</b><span>tap the pill by Analyze for detail</span></div>' +
        '<div class="lux-tile"><small>Fear &amp; Greed</small><b id="luxFg">—</b><span>crypto sentiment</span></div>' +
        '<div class="lux-tile"><small>India time</small><b id="luxClock">—</b><span id="luxDate"></span></div>' +
      '</div>' +
      '<div class="lux-actions">' +
        '<button type="button" data-go="pro">🧭 Pro Desk</button>' +
        '<button type="button" data-go="journal">📓 Trade journal</button>' +
        '<button type="button" data-go="alerts">🔔 Price alerts</button>' +
        '<button type="button" data-go="sources">🌐 Data sources</button>' +
        '<button type="button" data-go="top">⌕ Search symbol</button>' +
      '</div>';
    main.insertBefore(d, main.firstChild);
    d.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-go]"); if (!b) return;
      var go = b.getAttribute("data-go");
      if (go === "top") { var s = document.getElementById("searchInput"); if (s) { s.scrollIntoView({ behavior: "smooth", block: "center" }); s.focus(); } }
      else if (go === "journal") scrollToText(/trade journal/i);
      else if (go === "alerts") scrollToText(/price alerts/i);
      else if (go === "sources") scrollToText(/data sources/i);
      else scrollToText(/pro desk/i);
    });
    function tick() {
      if (document.hidden) return;
      var p = document.getElementById("luxPrice"); if (!p) return;
      p.textContent = firstPrice();
      document.getElementById("luxSymLab").textContent = "Live price · " + symbol();
      document.getElementById("luxLive").textContent = txt("liveTxt") || "connecting…";
      var ai = txt("aiVerdict").replace(/^🤖\s*/, "");
      document.getElementById("luxAi").textContent = ai || "—";
      document.getElementById("luxFg").textContent = txt("fgChip").replace(/^Fear & Greed:\s*/i, "") || "—";
      document.getElementById("luxClock").textContent = txt("clockIn") || "—";
      document.getElementById("luxDate").textContent =
        new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
    }
    tick(); setInterval(tick, 1000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
