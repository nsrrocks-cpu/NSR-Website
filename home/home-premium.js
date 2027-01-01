/* Premium front-page layer: keep the offer section alive across React
   hydration (same pattern as home-logos.js), lazy showreel video. */
(function () {
  var HTML = window.__premiumOfferHTML || "";
  function ensure() {
    if (document.getElementById("premium-offer")) return true;
    if (!HTML) return false;
    var work = document.getElementById("work");
    if (!work || !work.parentNode) return false;
    var tpl = document.createElement("template");
    tpl.innerHTML = HTML.trim();
    work.parentNode.insertBefore(tpl.content.firstChild, work);
    wire();
    return true;
  }
  function wire() {
    var v = document.getElementById("po-showreel");
    var btn = document.getElementById("po-play");
    if (!v || !btn || btn.dataset.wired) return;
    btn.dataset.wired = "1";
    function toggle() {
      if (v.paused) { v.play(); btn.classList.add("is-playing"); btn.setAttribute("aria-label", "Pause showreel"); }
      else { v.pause(); btn.classList.remove("is-playing"); btn.setAttribute("aria-label", "Play showreel"); }
    }
    btn.addEventListener("click", toggle);
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var saveData = navigator.connection && navigator.connection.saveData;
    if (!reduced && !saveData && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { v.play().catch(function () {}); btn.classList.add("is-playing"); }
          else if (!v.paused) { v.pause(); btn.classList.remove("is-playing"); }
        });
      }, { threshold: 0.45 }).observe(v);
    }
  }
  function boot() {
    ensure(); wire();
    var tries = 0;
    var mo = new MutationObserver(function () {
      if (ensure()) { wire(); }
      if (++tries > 60) mo.disconnect();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); ensure(); wire(); }, 12000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
