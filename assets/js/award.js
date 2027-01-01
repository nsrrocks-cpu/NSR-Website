/* Award layer behaviour: scroll reveal + header/sticky-CTA state.
   Progressive enhancement only — content is visible without this file,
   and everything stills under prefers-reduced-motion. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Header shadow + floating quote pill appear after the hero;
     the pill retires near the final CTA/footer so it never covers them. */
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY || 0;
      root.classList.toggle("aw-scrolled", y > 560);
      var nearEnd = y + window.innerHeight > document.body.scrollHeight - 900;
      root.classList.toggle("aw-near-end", nearEnd);
      ticking = false;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if (reduced || !("IntersectionObserver" in window)) return;
  root.classList.add("aw-js");

  function initReveal() {
  if (document.querySelector(".aw-reveal")) return;
  var targets = document.querySelectorAll(
    ".section-head, .plate, .po-card, .acc__row, .tool-card, .journal__card," +
    " .figure, .faq__row, .logo-package, .logo-case-card, .logo-hub-card," +
    " .logo-trust-item, .nr-gen__card, .logo-section__head"
  );
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("aw-in");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

  targets.forEach(function (el, i) {
    el.classList.add("aw-reveal");
    /* gentle stagger within a group, capped so nothing feels slow */
    el.style.transitionDelay = Math.min((i % 4) * 70, 210) + "ms";
    io.observe(el);
  });

  }
  /* Other studio scripts rebuild parts of the DOM after load;
     initialise once settled, with a retry if nodes were replaced. */
  if (document.readyState === "complete") setTimeout(initReveal, 500);
  else window.addEventListener("load", function () { setTimeout(initReveal, 500); });
  setTimeout(initReveal, 2200);

  /* Safety net: never leave content hidden if observation stalls. */
  setTimeout(function () {
    document.querySelectorAll(".aw-reveal:not(.aw-in)").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight) el.classList.add("aw-in");
    });
  }, 3500);
})();
