/* Polish guard: React hydration can restore the long hero lede /
   clients line after earlier guards disconnect, and the hero
   video sometimes sits paused. Keep the hero copy short (Landor
   restraint), keep the video playing muted+loop, and respect
   reduced-motion / data-saver by leaving the poster still.
   Persistent observer, idempotent, no content invented. */
(function () {
  "use strict";
  var LEDE = 'Custom <strong>logo design from $99</strong> — 2–3 original concepts in <strong>24–48 hours</strong>, editable vector files you own 100%.';
  var CLIENTS = 'Trusted by 140+ projects · Fast Feed · Zuflo · Fabricare · Healthcare Engine · SVHSPL · Distil + more';

  function calm() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (navigator.connection && navigator.connection.saveData);
  }

  function ensure() {
    var hero = document.querySelector(".hero");
    if (!hero) return;
    var lede = hero.querySelector(".hero__lede");
    if (lede && lede.textContent.trim().length > 170) lede.innerHTML = LEDE;
    var clients = hero.querySelector(".hero__clients");
    if (clients && clients.textContent.indexOf("Trusted by") !== 0) {
      clients.textContent = CLIENTS;
    }
    var bg = hero.querySelector(".hero__bg");
    var v = bg && bg.querySelector("video");
    if (bg && !v && !calm()) {
      v = document.createElement("video");
      v.className = "mem-hero-video";
      v.muted = true; v.loop = true; v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.setAttribute("aria-hidden", "true");
      v.poster = "/media/hero-poster-800.webp";
      v.src = "/media/hero-ai-designer.mp4";
      bg.insertBefore(v, bg.firstChild);
    }
    if (v) {
      v.muted = true; v.loop = true; v.playsInline = true;
      if (calm()) { if (!v.paused) v.pause(); }
      else if (v.paused && v.readyState >= 2) v.play().catch(function () {});
    }
  }

  function boot() {
    ensure();
    var pending = false;
    if ("MutationObserver" in window && document.body) {
      new MutationObserver(function () {
        if (pending) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; ensure(); });
      }).observe(document.body, { childList: true, subtree: true });
    }
    var tries = 0;
    var timer = setInterval(function () {
      ensure();
      if (++tries > 40) clearInterval(timer);
    }, 500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else boot();
})();
