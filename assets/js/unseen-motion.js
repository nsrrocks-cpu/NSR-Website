/* ==========================================================================
   NR Visual Studio — "Unseen Motion Architecture" behavior layer
   Lenis smooth scroll + ScrollTrigger sync, preloader choreography,
   masked split-line typography, context-aware magnetic cursor,
   scroll-velocity skew, media parallax and magnetic pull physics.
   Defensive by design: if Lenis/GSAP fail to load the page still works.
   ========================================================================== */
(function () {
  "use strict";

  var hasLenis = typeof window.Lenis !== "undefined";
  var hasGSAP = typeof window.gsap !== "undefined";
  var hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  var coarse = !!(window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches);
  var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var lenisInstance = null;
  var cursorWrap = null;
  var magneticCurrent = null;
  var flags = {};

  function each(list, fn) {
    Array.prototype.forEach.call(list, fn);
  }

  function preloader() {
    return document.querySelector(".ncw-preloader");
  }

  /* ---------------- Emergency fail-safe ----------------
     Never leave the curtain covering a page: reveal content and remove it. */
  function failSafe() {
    var p = preloader();
    if (p) {
      p.classList.add("ncw-preloader--leaving");
      p.style.display = "none";
    }
    each(document.querySelectorAll(".ncw-line-inner"), function (el) {
      el.classList.add("is-in");
    });
    each(document.querySelectorAll("[data-ncw-reveal]"), function (el) {
      el.classList.add("is-in");
    });
  }

  /* ---------------- Editorial curtain preloader ----------------
     Counts 00% -> 100% over 0.9s (eased), then slides the curtain up
     (CSS transition) and takes it out of the pointer/tab flow. */
  function initPreloader() {
    var pre = preloader();
    if (!pre || flags.preloader) return;
    flags.preloader = 1;
    var counter = pre.querySelector(".ncw-preloader__counter");
    var start = null;

    function finish() {
      pre.classList.add("ncw-preloader--leaving");
      setTimeout(function () {
        pre.style.display = "none";
      }, 900);
    }

    function tick(ts) {
      if (start === null) start = ts;
      var prog = Math.min(1, (ts - start) / 900);
      var eased = 1 - Math.pow(1 - prog, 3);
      if (counter) counter.textContent = Math.round(eased * 100) + "%";
      if (eased >= 1) { finish(); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------------- Headings as reveal targets ----------------
     The app renders client-side, so attributes are applied at runtime
     (idempotent — safe to run again after React commits). */
  function markRevealTargets() {
    each(document.querySelectorAll("h1, h2"), function (el) {
      if (!el.hasAttribute("data-ncw-reveal")) {
        el.setAttribute("data-ncw-reveal", "");
      }
    });
  }

  /* ---------------- Masked split-line typography ----------------
     Wraps the child nodes of each [data-ncw-reveal] element into
     .ncw-line-mask > .ncw-line-inner so lines rise in on scroll.
     Lines split at <br> boundaries; each line is staggered (0.08s). */
  function splitLineMasks() {
    var targets = document.querySelectorAll("[data-ncw-reveal]");
    var holdForCurtain = !!preloader() && !preloader().classList.contains("ncw-preloader--leaving");

    each(targets, function (el) {
      if (el.dataset.ncwSplit) return;
      el.dataset.ncwSplit = "1";

      var nodes = Array.prototype.slice.call(el.childNodes);
      var segments = [];
      var current = [];
      var i;

      for (i = 0; i < nodes.length; i++) {
        if (nodes[i].nodeName === "BR") {
          if (current.length) { segments.push(current); current = []; }
          /* A leftover <br> would render an empty line above the masks and
             change the heading's height (CLS) the moment it is split. */
          if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
        } else {
          current.push(nodes[i]);
        }
      }
      if (current.length) segments.push(current);
      if (!segments.length) segments = [current];

      for (var s = 0; s < segments.length; s++) {
        var mask = document.createElement("div");
        mask.className = "ncw-line-mask";
        var inner = document.createElement("div");
        /* If a heading was already revealed before React swapped the tree,
           rebuild it in place without replaying the slide-up transition. */
        var instant = !!flags.revealed;
        inner.className = "ncw-line-inner" + (instant ? " ncw-line-inner--instant is-in" : "");
        if (s > 0 && !instant) inner.style.transitionDelay = (s * 0.08) + "s";
        for (var j = 0; j < segments[s].length; j++) inner.appendChild(segments[s][j]);
        mask.appendChild(inner);
        el.appendChild(mask);
      }

      function reveal() {
        flags.revealed = 1;
        each(el.querySelectorAll(".ncw-line-inner"), function (n) {
          n.classList.add("is-in");
        });
        if (el.classList.contains("reveal")) el.classList.add("is-visible");
      }

      var rect = el.getBoundingClientRect();
      var onScreen = rect && rect.height > 0 && rect.top < window.innerHeight * 0.9;

      if (onScreen) {
        // Let the curtain lift reveal the hero rather than animate behind it.
        if (holdForCurtain) setTimeout(reveal, 1150);
        else reveal();
      } else if (window.ScrollTrigger) {
        try {
          window.ScrollTrigger.create({
            trigger: el,
            start: "top 88%",
            once: true,
            onEnter: reveal
          });
        } catch (err) {
          reveal();
        }
      } else {
        reveal();
      }
    });

    if (hasScrollTrigger && window.ScrollTrigger) {
      try { window.ScrollTrigger.refresh(); } catch (e) {}
    }
  }

  /* ---------------- Context-aware fluid cursor ----------------
     Crisp inner dot + a label pill that morphs into contextual copy
     ("VIEW WORK", "PLAY REEL", "START BRIEF", …). Hidden on touch. */
  function labelFor(target) {
    if (!target || !target.closest) return "";
    var labelled = target.closest("[data-cursor-label]");
    if (labelled) {
      return labelled.getAttribute("data-cursor-label") || (labelled.textContent || "").trim();
    }
    var mapped = target.closest("[data-cursor]");
    if (mapped) {
      var key = mapped.getAttribute("data-cursor");
      var table = { case: "VIEW WORK", magnet: "EXPLORE" };
      return table[key] || "VIEW WORK";
    }
    if (target.closest(".plate, .work-card, .journal__card")) return "VIEW WORK";
    if (target.closest(".playlink")) return "PLAY REEL";
    if (target.closest(".home-theme-toggle, .theme-toggle")) return "THEME";
    if (target.closest(".filter, .chip")) return "SELECT";
    if (target.closest(".btn--primary")) return "START BRIEF";
    if (target.closest(".btn, .nav__link")) return "OPEN";
    return "";
  }

  function initCursor() {
    if (coarse || cursorWrap || !document.body) return;
    cursorWrap = document.createElement("div");
    cursorWrap.className = "ncw-cursor";
    var dot = document.createElement("div");
    dot.className = "ncw-cursor__inner";
    var pill = document.createElement("div");
    pill.className = "ncw-cursor__pill";
    cursorWrap.appendChild(dot);
    cursorWrap.appendChild(pill);
    document.body.appendChild(cursorWrap);

    var shownLabel = null;

    document.addEventListener("pointermove", function (e) {
      cursorWrap.style.transform = "translate3d(" + e.clientX + "px, " + e.clientY + "px, 0)";
      var label = labelFor(e.target);
      if (label) {
        if (label !== shownLabel) {
          pill.textContent = label;
          shownLabel = label;
        }
        pill.classList.add("ncw-cursor--is-label");
        pill.style.display = "flex";
      } else {
        shownLabel = null;
        pill.classList.remove("ncw-cursor--is-label");
        pill.style.display = "none";
      }
    }, { passive: true });

    document.addEventListener("pointerleave", function () {
      pill.classList.remove("ncw-cursor--is-label");
      pill.style.display = "none";
      shownLabel = null;
    }, { passive: true });
  }

  /* ---------------- Lenis + ScrollTrigger + anchor interception ---------------- */
  function initLenisScroll() {
    if (!hasLenis || !hasScrollTrigger || flags.lenis) return;
    flags.lenis = 1;
    var lenis = new window.Lenis({ duration: 1.1, smoothWheel: true, syncTouch: false, autoRaf: false });
    lenisInstance = lenis;
    window.__ncwLenis = lenis;

    // Lenis 1.1.x only self-drives when autoRaf is set. Pump its loop from
    // GSAP's ticker so the scroll position and ScrollTrigger advance on the
    // same frame; without this the wheel is swallowed and the page never moves.
    try {
      if (window.gsap && window.gsap.ticker) {
        window.gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
        window.gsap.ticker.lagSmoothing(0);
      } else {
        (function loop(t) {
          lenis.raf(t);
          requestAnimationFrame(loop);
        })(0);
      }
    } catch (e) {}

    if (typeof lenis.on === "function") {
      lenis.on("scroll", function () {
        window.ScrollTrigger.update(lenis);
      });
    }

    document.addEventListener("click", function (e) {
      if (!e.target || !e.target.closest || e.metaKey || e.ctrlKey || e.shiftKey) return;
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var hash = a.getAttribute("href");
      if (!hash || hash.length < 2) return;
      var target;
      try { target = document.querySelector(hash); } catch (err) { return; }
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -76, duration: 0.9 });
    }, { passive: false });

    // Keep ScrollTrigger in sync once the app has painted its content.
    window.addEventListener("load", function () {
      try { window.ScrollTrigger.refresh(); } catch (e) {}
    });
  }

  /* ---------------- Pause smooth scroll behind modals/lightboxes ---------------- */
  function modalOpen() {
    var nodes = document.querySelectorAll(".modal, .cinema-lightbox");
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.hidden) continue;
      if (n.getAttribute("aria-hidden") === "true") continue;
      return true;
    }
    return false;
  }

  function initModalPause() {
    if (!hasLenis || flags.modal) return;
    flags.modal = 1;
    function sync() {
      if (!lenisInstance) return;
      if (modalOpen()) lenisInstance.stop();
      else lenisInstance.start();
    }
    if (typeof MutationObserver === "function") {
      new MutationObserver(sync).observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden", "class", "aria-hidden"]
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setTimeout(sync, 60);
    });
    sync();
  }

  /* ---------------- Scroll velocity skew + media parallax ---------------- */
  function initScrollFeel() {
    if (!hasGSAP || flags.scrollFeel) return;
    flags.scrollFeel = 1;

    var ticking = false;
    var lastY = window.scrollY || window.pageYOffset || 0;
    var idle = null;

    // Frames are queried per pass so cards re-rendered by the app's filters
    // keep the effect (the React tree replaces those nodes).
    function frames() {
      return document.querySelectorAll(".plate__media, .journal__media");
    }

    function resetSkew() {
      each(frames(), function (f) {
        f.style.setProperty("--ncw-skew", "0deg");
      });
    }

    function update() {
      ticking = false;
      var y = window.scrollY || window.pageYOffset || 0;
      var velocity = y - lastY;
      lastY = y;

      // Real scroll velocity, not a fabricated offset: cards lean with the
      // direction of travel, then settle back to square.
      var skew = Math.max(-0.9, Math.min(0.9, velocity * 0.08)).toFixed(2) + "deg";

      each(frames(), function (f) {
        var r = f.getBoundingClientRect();
        if (!r.height || r.bottom < -240 || r.top > window.innerHeight + 240) return;
        f.style.setProperty("--ncw-skew", skew);

        // Parallax is applied to the image through an independent transform
        // property, so the site's own hover zoom (transform) stays intact.
        var offset = (r.top + r.height / 2) - window.innerHeight / 2;
        var p = Math.max(-1, Math.min(1, offset / window.innerHeight));
        var img = f.querySelector("img");
        if (img) img.style.setProperty("--ncw-par", (p * -10).toFixed(1) + "px");
      });

      if (idle) clearTimeout(idle);
      idle = setTimeout(resetSkew, 160);
    }

    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener("scrollend", resetSkew, { passive: true });
  }

  /* ---------------- Magnetic pull physics ----------------
     Delegated so it survives client-side re-renders (filters, tabs). */
  function initMagnetic() {
    if (!hasGSAP || coarse || flags.magnetic) return;
    flags.magnetic = 1;
    var SEL = ".ncw-magnetic, .btn, .nav__link, .home-theme-toggle, .theme-toggle, .plate__action, .playlink";

    document.addEventListener("pointermove", function (e) {
      if (!e.target || !e.target.closest) return;
      var el = e.target.closest(SEL);
      if (el !== magneticCurrent) {
        if (magneticCurrent) {
          window.gsap.to(magneticCurrent, { x: 0, y: 0, duration: 0.5, ease: "elastic.out(1, 0.5)", overwrite: "auto" });
        }
        magneticCurrent = el;
      }
      if (!el) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var nx = (e.clientX - r.left) / r.width - 0.5;
      var ny = (e.clientY - r.top) / r.height - 0.5;
      var cap = el.classList.contains("nav__link") ? 4 : 9;
      window.gsap.to(el, { x: nx * cap, y: ny * cap * 0.8, duration: 0.4, ease: "power3.out", overwrite: "auto" });
    }, { passive: true });

    document.addEventListener("pointerleave", function () {
      if (magneticCurrent) {
        window.gsap.to(magneticCurrent, { x: 0, y: 0, duration: 0.5, ease: "elastic.out(1, 0.5)", overwrite: "auto" });
        magneticCurrent = null;
      }
    }, { passive: true });
  }

  /* ---------------- Enhancement pass (idempotent) ---------------- */
  function enhance() {
    markRevealTargets();
    splitLineMasks();
  }

  /* ---------------- Main init ---------------- */
  function init() {
    if (typeof document === "undefined") return;

    // Reduced motion: dismiss the curtain immediately, skip choreography.
    if (reduced) {
      failSafe();
      return;
    }

    // Missing libraries: degrade to the plain page, never trap the view.
    if (!(hasGSAP && hasScrollTrigger && hasLenis)) {
      setTimeout(failSafe, 150);
      return;
    }

    // Absolute guarantee the curtain leaves, even if a later step throws.
    setTimeout(function () {
      var p = preloader();
      if (p && p.style.display !== "none") {
        p.classList.add("ncw-preloader--leaving");
        setTimeout(function () { p.style.display = "none"; }, 900);
      }
    }, 2600);

    try { initPreloader(); } catch (e) {}
    try { enhance(); } catch (e) {}
    try { initCursor(); } catch (e) {}
    try { initLenisScroll(); } catch (e) {}
    try { initModalPause(); } catch (e) {}
    try { initScrollFeel(); } catch (e) {}
    try { initMagnetic(); } catch (e) {}

    // The app mounts client-side; re-run the idempotent pass afterwards so
    // headings rendered by React still receive the split-line treatment.
    function reEnhance() {
      try { enhance(); } catch (e) {}
    }
    requestAnimationFrame(function () { setTimeout(reEnhance, 120); });
    setTimeout(reEnhance, 700);
    window.addEventListener("load", function () { setTimeout(reEnhance, 80); });

    window.__ncwMotion = { ready: true };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
