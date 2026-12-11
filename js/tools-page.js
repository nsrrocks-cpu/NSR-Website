/* Creator Lab page helpers — route filters, year stamp, small UX touches. */
(function () {
  "use strict";

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  var routeApplied = false;

  function applyRouteFilter(attempt) {
    if (routeApplied) return;
    var path = location.pathname.replace(/\/+$/, "") || "/";
    var params = new URLSearchParams(location.search);
    var wantsSeo = /\/seo-tools$/.test(path) || params.get("cat") === "seo";
    if (!wantsSeo) return;

    var chip = document.querySelector('[data-tool-cat="seo"]');
    if (chip) {
      chip.click();
      routeApplied = true;
      return;
    }
    if (attempt < 25) setTimeout(function () { applyRouteFilter(attempt + 1); }, 80);
  }

  /* CSP-safe image fallback: data-fallback-src swaps once on error. */
  document.addEventListener("error", function (event) {
    var img = event.target;
    if (!img || img.tagName !== "IMG" || !img.dataset.fallbackSrc || img.dataset.fallbackStage === "1") return;
    img.dataset.fallbackStage = "1";
    img.src = img.dataset.fallbackSrc;
  }, true);

  function boot() {
    applyRouteFilter(0);

    /* Escape clears the search box when no tool workspace is open. */
    var search = document.getElementById("tools-search");
    if (search) {
      search.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && search.value) {
          search.value = "";
          search.dispatchEvent(new Event("input", { bubbles: true }));
          search.blur();
        }
      });
    }
  }

  /* Run now: defer order guarantees the engine has already initialised.
     The DOMContentLoaded listener covers the case where it hasn't. */
  boot();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  }
})();
