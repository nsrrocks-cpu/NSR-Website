/* Landor guard: React hydration re-renders #root and wipes the static
   Landor sections (hero line, Identity Worlds, statement) plus the
   premium-offer packages, same failure the home-premium/home-memorable
   guards were built for. This guard re-applies them whenever they
   vanish and keeps watching, so the live homepage a visitor sees
   (not just the static HTML a crawler sees) carries the Landor round
   and the $99/$249/$499 packages. Idempotent; no content invented —
   markup mirrors home/index.html exactly. */
(function () {
  "use strict";
  var WORLDS = "<section class=\"ld-worlds\" aria-label=\"Identity Worlds \u2014 concept samples\"><div class=\"shell\">\n<div class=\"ld-worlds__head\" data-reveal=\"true\"><p class=\"ld-worlds__tag\">Identity Worlds</p><p class=\"ld-worlds__note\">How a mark lives in the real world \u2014 concept samples, shown at full scale.</p></div>\n<div class=\"ld-grid\">\n<figure class=\"ld-plate ld-plate--wide\" data-reveal=\"true\"><div class=\"ld-plate__media\"><img src=\"/media/landor-cafe-bloom.svg?v=20270101ld1\" alt=\"Caf\u00e9 identity concept sample \u2014 Bloom storefront signage, branded cups and coffee packaging in morning light\" width=\"1280\" height=\"960\" loading=\"lazy\" decoding=\"async\"/></div><figcaption><span class=\"ld-plate__name\">Bloom</span><span class=\"ld-plate__kind\">Caf\u00e9 &amp; roastery identity</span><span class=\"ld-plate__sample\">Concept sample</span></figcaption></figure>\n<figure class=\"ld-plate\" data-reveal=\"true\"><div class=\"ld-plate__media\"><img src=\"/media/landor-packaging-aura.svg?v=20270101ld1\" alt=\"Packaging identity concept sample \u2014 Aura skincare boxes and bottles with a leaf logo mark\" width=\"1280\" height=\"960\" loading=\"lazy\" decoding=\"async\"/></div><figcaption><span class=\"ld-plate__name\">Aura</span><span class=\"ld-plate__kind\">Packaging identity</span><span class=\"ld-plate__sample\">Concept sample</span></figcaption></figure>\n<figure class=\"ld-plate\" data-reveal=\"true\"><div class=\"ld-plate__media\"><img src=\"/media/landor-realestate-haven.svg?v=20270101ld1\" alt=\"Real estate identity concept sample \u2014 Haven hoarding signage, brochure and business cards at dusk\" width=\"1280\" height=\"960\" loading=\"lazy\" decoding=\"async\"/></div><figcaption><span class=\"ld-plate__name\">Haven</span><span class=\"ld-plate__kind\">Real estate identity</span><span class=\"ld-plate__sample\">Concept sample</span></figcaption></figure>\n</div></div></section>";
  var STATEMENT = "<section class=\"ld-statement\" aria-label=\"Studio statement\"><p class=\"ld-statement__tag\" data-reveal=\"true\">Logo. Identity. Experience.</p><h2 class=\"ld-statement__line\" data-reveal=\"true\">A logo is small. The <em>trust</em> it carries is not.</h2><p class=\"ld-statement__sub\" data-reveal=\"true\">One senior designer, end to end \u2014 strategy in the mark, craft in every application, files your business can actually use. Concepts in 24\u201348 hours, owned by you forever.</p><a class=\"ld-statement__cta\" href=\"#premium-offer\" data-reveal=\"true\">See packages from $99</a></section>";

  function insert(html, before) {
    if (!before || !before.parentNode) return false;
    var tpl = document.createElement("template");
    tpl.innerHTML = html.trim();
    before.parentNode.insertBefore(tpl.content.firstChild, before);
    return true;
  }

  function ensure() {
    var ok = true;

    /* Hero three-word line */
    var meta = document.querySelector(".hero__meta");
    if (meta && meta.firstElementChild) {
      if (meta.firstElementChild.textContent.trim() !== "Logo. Identity. Experience.") {
        meta.firstElementChild.textContent = "Logo. Identity. Experience.";
      }
    } else ok = false;

    var work = document.getElementById("work");
    var premium = document.getElementById("premium-offer");

    /* Identity Worlds plates, work-forward before packages/work */
    if (!document.querySelector(".ld-worlds")) {
      ok = insert(WORLDS, premium || work) && ok;
    }

    /* Packages $99/$249/$499: re-inject premium-offer if hydration ate it */
    if (!document.getElementById("premium-offer")) {
      var html = window.__premiumOfferHTML || "";
      if (html && work) ok = insert(html, work) && ok;
      else ok = false;
    }

    /* Full-screen statement before disciplines */
    if (!document.querySelector(".ld-statement")) {
      var anchor = document.getElementById("disciplines") ||
        document.querySelector(".site-footer") || document.querySelector("footer");
      ok = insert(STATEMENT, anchor) && ok;
    }

    return ok;
  }

  function boot() {
    ensure();
    /* Hydration + later React re-renders (theme, filters) can wipe the
       sections again; keep restoring them, throttled to animation frames. */
    var pending = false;
    if ("MutationObserver" in window && document.body) {
      new MutationObserver(function () {
        if (pending) return;
        if (document.querySelector(".ld-worlds") &&
            document.querySelector(".ld-statement") &&
            document.getElementById("premium-offer")) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; ensure(); });
      }).observe(document.body, { childList: true, subtree: true });
    }
    /* Belt and braces for the first seconds while hydration settles. */
    var tries = 0;
    var timer = setInterval(function () {
      ensure();
      if (++tries > 75) clearInterval(timer);
    }, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
