/* ==========================================================================
   NR Visual Studio — "Unseen Motion Architecture" behavior layer
   Lenis smooth scroll + ScrollTrigger sync, preloader choreography,
   smart line-mask text splitters, context-aware magnetic cursor,
   scroll-velocity skew, media parallax, and magnetic pull physics.
   All defensive: if Lenis/GSAP fail to load, it degrades gracefully.
   ========================================================================== */
(function () {
  "use strict";

  // Defensive feature detection
  var hasLenis = typeof window.Lenis !== "undefined";
  var hasGSAP = typeof window.gsap !== "undefined";
  var hasScrollTrigger = typeof window.ScrollTrigger !== "undefined";
  var lenisInstance = null;
  var CURSOR_LABELS = { case: "VIEW WORK", magnet: "EXPLORE" };

  function failSafe() {
    var p = document.querySelector(".ncw-preloader");
    if (p) {
      p.style.display = "none";
      p.classList.add("ncw-preloader--leaving");
    }
    var dots = document.querySelectorAll("[data-ncw-reveal]");
    Array.prototype.forEach.call(dots, function (el) {
      el.classList.add("is-in");
    });
  }

  /* ---------------- Preloader choreography ----------------
     Counts 00% -> 100% over 0.9s (eased), then slides the curtain up
     (CSS transition) and removes it from pointer/tab flow. */
  function initPreloader() {
    if (!hasGSAP) return;
    var pre = document.querySelector(".ncw-preloader");
    if (!pre) return;
    var counter = pre.querySelector(".ncw-preloader__counter");
    var start = null;
    function tick(ts) {
      if (start === null) start = ts;
      var prog = Math.min(1, (ts - start) / 900);
      var eased = 1 - Math.pow(1 - prog, 3);
      if (counter) counter.textContent = Math.round(eased * 100) + "%";
      if (eased >= 1) {
        pre.classList.add("ncw-preloader--leaving");
        setTimeout(function () {
          pre.style.display = "none";
        }, 850);
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------------- Smart Line-Mask Text Splitter ----------------
     Wraps the child nodes of each [data-ncw-reveal] element into
     .ncw-line-mask > .ncw-line-inner so lines rise in on scroll.
     Lines are split at <br> boundaries; each line is staggered
     (0.08s) by the CSS transition-delay. */
  function splitLineMasks() {
    var targets = document.querySelectorAll("[data-ncw-reveal]");
    Array.prototype.forEach.call(targets, function (el) {
      if (el.dataset.ncwSplit) return;
      el.dataset.ncwSplit = "1";
      // Partition child nodes into segments at <br> boundaries.
      var nodes = Array.prototype.slice.call(el.childNodes);
      var segments = [];
      var current = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].nodeName === "BR") {
          if (current.length) { segments.push(current); current = []; }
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
        inner.className = "ncw-line-inner";
        if (s > 0) inner.style.transitionDelay = (s * 0.08) + "s";
        var seg = segments[s];
        for (var j = 0; j < seg.length; j++) inner.appendChild(seg[j]);
        mask.appendChild(inner);
        el.appendChild(mask);
      }
      var rect = el.getBoundingClientRect();
      if (rect && rect.top < window.innerHeight * 0.85) {
        // Already on screen — reveal immediately.
        var inners = el.querySelectorAll(".ncw-line-inner");
        Array.prototype.forEach.call(inners, function (i) { i.classList.add("is-in"); });
        if (el.classList.contains("reveal")) {
          el.classList.add("is-visible");
        }
      } else if (window.ScrollTrigger) {
        try {
          ScrollTrigger.create(el, {
            trigger: el,
            start: "top 85%",
            once: true,
            onEnter: function () {
              var inners = el.querySelectorAll(".ncw-line-inner");
              Array.prototype.forEach.call(inners, function (i) { i.classList.add("is-in"); });
            }
          });
        } catch (err) {
          var inners2 = el.querySelectorAll(".ncw-line-inner");
          Array.prototype.forEach.call(inners2, function (i) { i.classList.add("is-in"); });
        }
      } else {
        var inners3 = el.querySelectorAll(".ncw-line-inner");
        Array.prototype.forEach.call(inners3, function (i) { i.classList.add("is-in"); });
      }
    });
  }

  /* ---------------- Context-Aware Fluid Magnetic Cursor ----------------
     Crisp inner dot + a pill that morphs into a label badge
     ("VIEW WORK", "PLAY REEL", "EXPLORE", "START BRIEF", ...) when
     hovering interactive cards / CTAs. Strictly hidden on touch. */
  function initCursor() {
    if (!hasGSAP) return;
    if (window.matchMedia("(hover: none), (pointer: coarse)").matches) return;

    var dot = document.createElement("div");
    dot.className = "ncw-cursor__inner";
    var pill = document.createElement("div");
    pill.className = "ncw-cursor__pill";
    var wrap = document.createElement("div");
    wrap.className = "ncw-cursor";
    wrap.appendChild(dot);
    wrap.appendChild(pill);
    document.body.appendChild(wrap);

    var posX = 0;
    var posY = 0;

    function setPosition(x, y) {
      posX = x;
      posY = y;
      wrap.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
      dot.style.transform = "translate3d(" + x + "px, " + y + "px, 0)";
    }

    function showLabel(txt) {
      pill.textContent = txt || "";
      pill.classList.add("ncw-cursor--is-label");
      pill.style.display = "flex";
      pill.style.transform = "translate3d(" + (posX - 40) + "px, " + (posY - 16) + "px, 0)";
    }

    function hideLabel() {
      pill.classList.remove("ncw-cursor--is-label");
      pill.style.display = "none";
    }

    document.addEventListener("pointermove", function (e) {
      var r = wrap.getBoundingClientRect();
      var x = e.clientX - (r.left || 0);
      var y = e.clientY - (r.top || 0);
      setPosition(x, y);
      var t = e.target;
      if (!t || !t.closest) return;
      var labelEl = t.closest("[data-cursor-label]");
      if (labelEl) {
        showLabel(labelEl.getAttribute("data-cursor-label") || labelEl.textContent.trim());
      } else {
        var m = t.closest("[data-cursor]");
        if (m) {
          var val = m.getAttribute("data-cursor");
          showLabel(CURSOR_LABELS[val] || "VIEW WORK");
        } else {
          hideLabel();
        }
      }
    }, { passive: true });

    document.addEventListener("pointerleave", hideLabel, { passive: true });
  }

  /* ---------------- Lenis + ScrollTrigger sync, anchor interception ---------------- */
  function initLenisScroll() {
    if (!hasLenis || !hasScrollTrigger) return;
    var lenis = new window.Lenis({ duration: 1.2, smoothWheel: true });
    lenisInstance = lenis;
    window.__ncwLenis = lenis;
    if (typeof lenis.on === "function") {
      lenis.on("scroll", function () {
        window.ScrollTrigger.update(lenis);
      });
    }
    document.addEventListener("click", function (e) {
      if (!e.target || !e.target.closest) return;
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var hash = a.getAttribute("href");
      if (hash && hash.charAt(0) === "#" && hash.length > 1) {
        var target = document.querySelector(hash);
        if (target) {
          e.preventDefault();
          lenis.scrollTo(target, { offset: -76, duration: 0.9 });
        }
      }
    }, { passive: true });
  }

  /* ---------------- Modal pausing (MutationObserver) ----------------
     Stop Lenis while a lightbox/modal is open, restart when closed. */
  function initModalPause() {
    if (!hasLenis) return;
    function check() {
      var nodes = document.querySelectorAll(".cinema-lightbox");
      var open = false;
      for (var i = 0; i < nodes.length; i++) {
        if (!nodes[i].hidden) { open = true; break; }
      }
      if (open && lenisInstance) lenisInstance.stop();
      else if (!open && lenisInstance) lenisInstance.start();
    }
    if (typeof MutationObserver === "function") {
      var obs = new MutationObserver(check);
      obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    }
    check();
  }

  /* ---------------- Scroll-Velocity Skew & Media Parallax ---------------- */
  function initVelocitySkew() {
    if (!hasGSAP) return;
    var cards = document.querySelectorAll(".work-card, .article-card");
    var wraps = document.querySelectorAll(".ncw-media-wrap");
    var resetTimer = null;

    function resetSkew() {
      if (resetTimer) clearTimeout(resetTimer);
      cards.forEach(function (c) {
        c.style.setProperty("--skew", "0deg");
        c.classList.remove("ncw-velocity-skew");
      });
    }

    function update() {
      if (resetTimer) clearTimeout(resetTimer);
      var y = window.scrollY || 0;
      cards.forEach(function (c) {
        var frac = ((y % 400) / 400) - 0.5;
        var skew = Math.max(-3, Math.min(3, frac * 6));
        c.style.setProperty("--skew", skew.toFixed(2) + "deg");
        if (skew === 0) {
          c.classList.remove("ncw-velocity-skew");
        } else {
          c.classList.add("ncw-velocity-skew");
        }
      });
      wraps.forEach(function (w) {
        var rect = w.getBoundingClientRect();
        if (!rect || !rect.height) return;
        var offset = (rect.top + rect.height / 2) - (window.innerHeight / 2);
        var p = Math.max(-1, Math.min(1, (offset / (rect.height || 1)) * 0.5));
        var targetY = p * -40;
        gsap.to(w, { y: targetY, duration: 0.3, ease: "none" });
      });
    }

    window.addEventListener("scroll", update, { passive: true });
    if (typeof window.addEventListener === "function") {
      window.addEventListener("scrollend", resetSkew, { passive: true });
    }
    // Fallback idle reset when scrollend is unavailable.
    window.addEventListener("scroll", function () {
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(resetSkew, 150);
    }, { passive: true });
  }

  /* ---------------- Magnetic Pull Physics ----------------
     Primary CTAs, nav links and the theme switcher are gently pulled
     toward the pointer (max ~10px), snapping back elastically. */
  function initMagnetic() {
    if (!hasGSAP) return;
    var els = document.querySelectorAll(".ncw-magnetic, .btn--primary, .btn--magnet, a.nav__link, .theme-toggle");
    Array.prototype.forEach.call(els, function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        if (!r || !r.width || !r.height) return;
        var nx = (e.clientX - r.left) / r.width - 0.5;
        var ny = (e.clientY - r.top) / r.height - 0.5;
        gsap.to(el, { x: nx * 10, y: ny * 8, duration: 0.4, ease: "power3.out" });
      });
      el.addEventListener("pointerleave", function () {
        gsap.to(el, { x: 0, y: 0, duration: 0.45, ease: "elastic.out(1, 0.45)" });
      });
    });
  }

  /* ---------------- Main init ---------------- */
  function init() {
    if (typeof document === "undefined") return;

    // Reduced motion: dismiss the preloader immediately and skip all
    // choreography (the CSS reduced-motion block neutralizes the rest).
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      failSafe();
      return;
    }

    // If the required libraries are missing, fail over immediately.
    if (!(hasGSAP && hasScrollTrigger && hasLenis)) {
      setTimeout(failSafe, 120);
      return;
    }

    setTimeout(function () {
      var p = document.querySelector(".ncw-preloader");
      if (p && !p.classList.contains("ncw-preloader--leaving")) {
        p.style.display = "none";
        p.classList.add("ncw-preloader--leaving");
      }
    }, 2500);

    try {
      initPreloader();
      if (hasGSAP && hasScrollTrigger) {
        splitLineMasks();
        initCursor();
      }
      if (hasLenis && hasScrollTrigger) {
        initLenisScroll();
        initModalPause();
      }
      if (hasGSAP) {
        initVelocitySkew();
        initMagnetic();
      }
    } catch (e) {
      // Graceful degradation: never throw on runtime issues.
      if (window.console && window.console.warn) {
        window.console.warn("unseen-motion init error: " + (e && e.message));
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
