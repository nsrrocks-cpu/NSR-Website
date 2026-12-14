/* ==========================================================================
   POINTER & TOUCH LAYER — home page only (index.html)
   Progressive enhancement: if this fails, the page still works.

   It writes custom properties and one class; css/home-pointer.css decides how
   they look. Fine pointers only — on a touch device, and under
   prefers-reduced-motion, this returns immediately and the stylesheet's
   :active press states carry the feedback instead. Nothing here reads layout
   back after measuring, and every listener is passive.
   ========================================================================== */
(function () {
  "use strict";

  var root = document.documentElement;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  /* Hero: a light pool in the scrim follows the pointer, then fades on leave. */
  var hero = document.querySelector(".hero");
  if (hero) {
    hero.addEventListener(
      "pointermove",
      function (e) {
        var r = hero.getBoundingClientRect();
        if (!r.width || !r.height) return;
        root.style.setProperty("--px", (((e.clientX - r.left) / r.width) * 100).toFixed(2) + "%");
        root.style.setProperty("--py", (((e.clientY - r.top) / r.height) * 100).toFixed(2) + "%");
        hero.classList.add("is-lit");
      },
      { passive: true }
    );
    var dim = function () { hero.classList.remove("is-lit"); };
    hero.addEventListener("pointerleave", dim, { passive: true });
    hero.addEventListener("pointercancel", dim, { passive: true });
  }

  /* Cards: --mx/--my steer the light pool and the glare, --ix/--iy let the
     still lean inside its frame. app.js already feeds --mx/--my to work and
     service cards for its own spotlight — writing the same value twice is
     harmless, and one shared handler keeps the maths in a single place. */
  var cards = document.querySelectorAll(".work-card, .service-card, .faq-card");
  Array.prototype.forEach.call(cards, function (card) {
    var still = card.querySelector(".work-card__media img");
    var raf = 0;
    card.addEventListener(
      "pointermove",
      function (e) {
        var r = card.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var nx = (e.clientX - r.left) / r.width;
        var ny = (e.clientY - r.top) / r.height;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(function () {
          card.style.setProperty("--mx", (nx * 100).toFixed(1) + "%");
          card.style.setProperty("--my", (ny * 100).toFixed(1) + "%");
          if (still) {
            still.style.setProperty("--ix", ((nx - 0.5) * 14).toFixed(2) + "px");
            still.style.setProperty("--iy", ((ny - 0.5) * 12).toFixed(2) + "px");
          }
        });
      },
      { passive: true }
    );
    var rest = function () {
      cancelAnimationFrame(raf);
      if (still) {
        still.style.setProperty("--ix", "0px");
        still.style.setProperty("--iy", "0px");
      }
    };
    card.addEventListener("pointerleave", rest, { passive: true });
    card.addEventListener("pointercancel", rest, { passive: true });
  });

  /* Client logos: the mark leans a few pixels toward the cursor, settles back. */
  var tiles = document.querySelectorAll(".logo-tile");
  Array.prototype.forEach.call(tiles, function (tile) {
    if (!tile.querySelector("img")) return;
    tile.addEventListener(
      "pointermove",
      function (e) {
        var r = tile.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var nx = (e.clientX - r.left) / r.width - 0.5;
        var ny = (e.clientY - r.top) / r.height - 0.5;
        tile.style.setProperty("--lx", (nx * 12).toFixed(2) + "px");
        tile.style.setProperty("--ly", (ny * 9).toFixed(2) + "px");
      },
      { passive: true }
    );
    var settle = function () {
      tile.style.setProperty("--lx", "0px");
      tile.style.setProperty("--ly", "0px");
    };
    tile.addEventListener("pointerleave", settle, { passive: true });
    tile.addEventListener("pointercancel", settle, { passive: true });
  });
})();
