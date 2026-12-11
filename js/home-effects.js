/* Homepage effects salvaged from the old inline scripts, externalised for CSP.
   Everything here is progressive enhancement: if it fails, the page still works. */
(function () {
  "use strict";

  var prefersReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---- Featured tools wheel: link to real Creator Lab tools ---- */
  var FEATURED_TOOLS = [
    { id: "video-editor", name: "Quick Video Editor (VEED-style)", cat: "Video & Reels", href: "/tools/video-editor/" },
    { id: "ai-photo-enhancer", name: "AI Photo Enhancer", cat: "AI & Smart Media" },
    { id: "ai-background-remover-cutout", name: "AI Background Remover & Cutout", cat: "AI & Smart Media" },
    { id: "ai-caption-hashtag-generator", name: "AI Caption & Hashtag Generator", cat: "AI & Smart Media" }
  ];

  function buildFeaturedTools() {
    var grid = document.getElementById("featured-tools-grid");
    if (!grid || grid.children.length) return;
    FEATURED_TOOLS.forEach(function (tool) {
      var card = document.createElement("a");
      card.className = "tool-card";
      card.href = tool.href || ("/tools/?tool=" + encodeURIComponent(tool.id));
      var name = document.createElement("strong");
      name.className = "tool-name";
      name.textContent = tool.name;
      var cat = document.createElement("span");
      cat.className = "tool-desc";
      cat.textContent = tool.cat;
      card.appendChild(name);
      card.appendChild(cat);
      grid.appendChild(card);
    });
  }

  /* ---- Magnetic NR logo: gentle pull + tilt on fine pointers only ---- */
  function initMagneticLogo() {
    if (prefersReduce || !finePointer) return;
    var logo = document.querySelector(".brand.logo-magnetic");
    if (!logo) return;
    var raf = 0;
    document.addEventListener("pointermove", function (e) {
      if (raf) return;
      raf = window.requestAnimationFrame(function () {
        raf = 0;
        var r = logo.getBoundingClientRect();
        if (r.width === 0) return;
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width;
        var dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        var near = Math.abs(dx) < 3 && Math.abs(dy) < 3;
        if (!near) {
          logo.style.transform = "";
          return;
        }
        var pullX = Math.max(-1, Math.min(1, dx)) * 6;
        var pullY = Math.max(-1, Math.min(1, dy)) * 4;
        var tiltY = Math.max(-1, Math.min(1, dx)) * 6;
        var tiltX = -Math.max(-1, Math.min(1, dy)) * 6;
        logo.style.transform =
          "translate(" + pullX.toFixed(1) + "px," + pullY.toFixed(1) + "px) " +
          "perspective(600px) rotateX(" + tiltX.toFixed(1) + "deg) rotateY(" + tiltY.toFixed(1) + "deg)";
      });
    }, { passive: true });
    logo.addEventListener("pointerleave", function () { logo.style.transform = ""; });
  }

  /* Duplicate marquee items once so the CSS -50% loop is seamless. */
  function buildMarquee() {
    var strip = document.getElementById("marquee-strip");
    if (!strip || strip.dataset.duplicated) return;
    strip.dataset.duplicated = "1";
    Array.prototype.forEach.call(strip.querySelectorAll(".marquee__item"), function (item) {
      var clone = item.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      strip.appendChild(clone);
    });
  }

  /* Hero word rotator: cycle the active word (skipped for reduced motion). */
  function initRotator() {
    if (prefersReduce) return;
    var words = Array.prototype.slice.call(document.querySelectorAll(".ncw-rotator-word"));
    if (words.length < 2) return;
    var idx = words.findIndex(function (w) { return w.classList.contains("is-active"); });
    if (idx < 0) idx = 0;
    setInterval(function () {
      words[idx].classList.remove("is-active");
      idx = (idx + 1) % words.length;
      words[idx].classList.add("is-active");
    }, 2600);
  }

  /* Hero feature cards negative parallax background (scroll-driven). */
  function initHeroParallax() {
    if (prefersReduce) return;
    var hero = document.getElementById('hero');
    if (!hero) return;
    var raf = 0;
    function update() {
      raf = 0;
      var rect = hero.getBoundingClientRect();
      var vh = window.innerHeight || 1;
      var progress = (vh - rect.top) / (vh + rect.height);
      var offset = Math.max(-1, Math.min(1, progress - 0.5)) * 90;
      hero.style.setProperty('--hero-parallax', offset.toFixed(1) + 'px');
    }
    function onScroll() {
      if (raf) return;
      raf = window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  function init() {
    buildFeaturedTools();
    buildMarquee();
    initMagneticLogo();
    initRotator();
    initHeroParallax();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
