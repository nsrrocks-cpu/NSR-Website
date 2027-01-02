/* Top-sites guard (2027-01-02): React hydration re-renders #root and
   wipes static-only homepage sections (same failure landor.js /
   home-memorable.js guard against). This guard keeps the intent
   gateway ("What do you need?"), the after-work CTA band and the
   final-CTA primary button present in the rendered page a visitor
   actually sees. Idempotent, markup mirrors home/index.html,
   no content invented — prices/claims are the site's existing ones. */
(function () {
  "use strict";
  var WA_LOGO = "https://wa.me/919241111191?text=Hi%20Natwar%2C%20I'm%20looking%20for%20a%20logo%20%26%20brand%20identity%20package%20for%20my%20business.%20My%20business%20name%20and%20city%20are%3A";

  var ICONS = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/></svg>',
    identity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 11h6M7 15h10"/></svg>',
    brochure: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h5v16H5zM10 4h4v16h-4zM14 4h5v16h-5z"/></svg>'
  };

  var GATEWAY =
    '<section class="top-gateway" aria-label="What do you need?"><div class="shell">' +
    '<div class="top-gateway__head"><div><p class="top-gateway__tag">Start here</p>' +
    '<h2 class="top-gateway__title">What do you need?</h2></div>' +
    '<p class="top-gateway__proof"><b>140+ projects</b> · 20+ industries · fixed price in writing · 100% copyright transfer · UAE starter AED 365, bilingual Arabic/English available</p></div>' +
    '<div class="top-grid">' +
    '<a class="top-card" href="/logo-design/"><span class="top-card__icon">' + ICONS.logo + '</span>' +
    '<span class="top-card__name">Logo Design</span>' +
    '<span class="top-card__desc">2–3 original concepts in 24–48 hours, editable vector files you own.</span>' +
    '<span class="top-card__meta"><span class="top-card__price">From $99</span><span class="top-card__go">See packages</span></span></a>' +
    '<a class="top-card" href="/logo-design/#packages"><span class="top-card__icon">' + ICONS.identity + '</span>' +
    '<span class="top-card__name">Brand Identity</span>' +
    '<span class="top-card__desc">Logo system, colours, typography and brand sheet — ready for signboard to social.</span>' +
    '<span class="top-card__meta"><span class="top-card__price">From $249</span><span class="top-card__go">See packages</span></span></a>' +
    '<a class="top-card" href="/business-card/"><span class="top-card__icon">' + ICONS.card + '</span>' +
    '<span class="top-card__name">Business Cards</span>' +
    '<span class="top-card__desc">Print-ready cards matched to your logo, front and back — QR, bleed and CMYK included.</span>' +
    '<span class="top-card__meta"><span class="top-card__price">Fixed quote</span><span class="top-card__go">See details</span></span></a>' +
    '<a class="top-card" href="/brochure/"><span class="top-card__icon">' + ICONS.brochure + '</span>' +
    '<span class="top-card__name">Brochures &amp; Pamphlets</span>' +
    '<span class="top-card__desc">Menus, flyers and brochures that carry the same identity everywhere.</span>' +
    '<span class="top-card__meta"><span class="top-card__price">Fixed quote</span><span class="top-card__go">See details</span></span></a>' +
    '</div>' +
    '<p class="top-industries__label">Branding by industry — read the guide, then scope your logo:</p>' +
    '<div class="top-industries">' +
    '<a href="/blog/?article=dental-and-medical-clinic-logo-design-patient-trust-guide">Clinics &amp; dental</a>' +
    '<a href="/blog/?article=bakery-and-coffee-shop-brand-identity-cups-windows-guide">Cafés &amp; bakeries</a>' +
    '<a href="/blog/?article=real-estate-and-architecture-firm-branding-hoardings-brochures">Real estate</a>' +
    '<a href="/blog/?article=b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode">Startups &amp; SaaS</a>' +
    '<a href="/blog/?article=hair-salon-and-medspa-brand-identity-monograms-foil-guide">Salons &amp; medspa</a>' +
    '</div>' +
    '<p class="top-gateway__also">Also available: <a href="/video-editing/">video editing</a> · <a href="/tools/">123 free creator tools</a> · <a href="/blog/">27 branding guides</a></p>' +
    '</div></section>';

  var CTABAND =
    '<section class="top-ctaband" aria-label="Start your logo project"><div class="shell">' +
    '<div class="top-ctaband__inner"><div class="top-ctaband__copy">' +
    '<h2 class="top-ctaband__title">Your logo could look like this.</h2>' +
    '<p class="top-ctaband__sub">Concepts in 24–48 hours, fixed price in writing, files you own 100%. Packages from $99.</p></div>' +
    '<div class="top-ctaband__actions">' +
    '<a class="top-btn top-btn--primary" href="#configure">Scope a logo project</a>' +
    '<a class="top-btn top-btn--ghost" href="' + WA_LOGO + '" target="_blank" rel="noopener noreferrer">WhatsApp now</a>' +
    '</div></div></div></section>';

  function insertBefore(html, before) {
    if (!before || !before.parentNode) return false;
    var tpl = document.createElement("template");
    tpl.innerHTML = html.trim();
    before.parentNode.insertBefore(tpl.content.firstChild, before);
    return true;
  }
  function insertAfter(html, after) {
    if (!after || !after.parentNode) return false;
    return insertBefore(html, after.nextSibling) ||
      (after.parentNode.appendChild((function () {
        var t = document.createElement("template");
        t.innerHTML = html.trim(); return t.content.firstChild;
      })()), true);
  }

  function ensure() {
    var ok = true;
    /* Buyer-first nav: logo/packages/cards/brochures, video demoted */
    var nav = document.querySelector(".nav");
    if (nav && (!nav.dataset.buyerNav || !nav.querySelector('a[href="/logo-design/"]') || !nav.querySelector('a[href="/business-card/"]'))) {
      nav.dataset.buyerNav = "1";
      nav.innerHTML =
        '<a href="#work" class="nav__link">Work</a>' +
        '<a href="/logo-design/" class="nav__link">Logo Design</a>' +
        '<a href="/logo-design/#packages" class="nav__link">Packages</a>' +
        '<a href="/business-card/" class="nav__link">Business Cards</a>' +
        '<a href="/brochure/" class="nav__link">Brochures</a>' +
        '<a href="#faq" class="nav__link">FAQ</a>';
    }
    var mnav = document.querySelector(".mobile-nav");
    if (mnav && (!mnav.dataset.buyerNav || !mnav.querySelector('a[href="/logo-design/"]') || !mnav.querySelector('a[href="/brochure/"]'))) {
      mnav.dataset.buyerNav = "1";
      var cta = mnav.querySelector(".btn");
      mnav.innerHTML =
        '<a href="#work" class="mobile-nav__link">Work</a>' +
        '<a href="/logo-design/" class="mobile-nav__link">Logo Design</a>' +
        '<a href="/logo-design/#packages" class="mobile-nav__link">Packages</a>' +
        '<a href="/business-card/" class="mobile-nav__link">Business Cards</a>' +
        '<a href="/brochure/" class="mobile-nav__link">Brochures</a>' +
        '<a href="#faq" class="mobile-nav__link">FAQ</a>';
      if (cta) mnav.appendChild(cta);
    }
    if (document.title.indexOf("Video Editing") > -1)
      document.title = "Natwar Rathore Creative World — Logo & Brand Identity Studio";
    document.querySelectorAll(".figure__label").forEach(function (el) {
      if (el.textContent.trim() === "Reels turnaround") el.textContent = "First concepts";
    });
    document.querySelectorAll('a[href*="I%20need%20business%20card%20design"]').forEach(function (a) {
      if (!a.classList.contains("top-card")) { a.href = "/business-card/"; a.removeAttribute("target"); }
    });
    document.querySelectorAll('a[href*="I%20need%20a%20brochure"]').forEach(function (a) {
      if (!a.classList.contains("top-card")) { a.href = "/brochure/"; a.removeAttribute("target"); }
    });
    var hero = document.querySelector(".hero");
    var worlds = document.querySelector(".ld-worlds");
    var premium = document.getElementById("premium-offer");
    var work = document.getElementById("work");

    /* Intent gateway directly after hero (before Identity Worlds) */
    if (!document.querySelector(".top-gateway")) {
      ok = (insertBefore(GATEWAY, worlds || premium || work) ||
            insertAfter(GATEWAY, hero)) && ok;
    }

    /* Consistent CTA band right after the work section */
    if (!document.querySelector(".top-ctaband")) {
      var anchor = document.querySelector(".proof-strip") ||
        document.querySelector(".ld-statement") ||
        document.getElementById("disciplines");
      ok = (insertBefore(CTABAND, anchor) || insertAfter(CTABAND, work)) && ok;
    }

    /* Final CTA: same primary wording first */
    var row = document.querySelector(".cta__row");
    if (row && !row.querySelector(".top-btn--primary")) {
      var a = document.createElement("a");
      a.className = "top-btn top-btn--primary";
      a.href = "#configure";
      a.textContent = "Scope a logo project";
      row.insertBefore(a, row.firstChild);
    } else if (!row) ok = false;

    return ok;
  }

  function present() {
    var nav = document.querySelector(".nav");
    var mnav = document.querySelector(".mobile-nav");
    return document.querySelector(".top-gateway") &&
      document.querySelector(".top-ctaband") &&
      document.querySelector(".cta__row .top-btn--primary") &&
      (!nav || (nav.dataset.buyerNav && nav.querySelector('a[href="/logo-design/"]') && nav.querySelector('a[href="/business-card/"]'))) &&
      (!mnav || (mnav.dataset.buyerNav && mnav.querySelector('a[href="/logo-design/"]') && mnav.querySelector('a[href="/brochure/"]')));
  }

  /* Nav innerHTML replacement kills React handlers, so mobile-menu links
     never closed the menu. Delegated temp patch: any mobile-nav link click
     closes the menu + resets aria-expanded (guard itself stays — the
     gateway depends on it). Also mirrors menu-open onto <html> so CSS can
     hide floating focusables (theme toggle / sticky CTA) under the menu. */
  function closeMobileMenu() {
    var mnav = document.querySelector(".mobile-nav");
    if (mnav) mnav.classList.remove("open", "is-open", "show", "active");
    var toggle = document.querySelector(".nav__toggle");
    if (toggle) { toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "Open navigation menu"); }
    document.documentElement.classList.remove("aw-menu-open");
    if (document.body) document.body.classList.remove("menu-open", "nav-open");
  }
  function bindMenuClose() {
    if (document.documentElement.dataset.awMenuClose) return;
    document.documentElement.dataset.awMenuClose = "1";
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest(".mobile-nav a") : null;
      if (a) closeMobileMenu();
    });
    var sync = function () {
      var toggle = document.querySelector(".nav__toggle");
      var open = !!(toggle && toggle.getAttribute("aria-expanded") === "true");
      document.documentElement.classList.toggle("aw-menu-open", open);
    };
    if ("MutationObserver" in window) {
      new MutationObserver(sync).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["aria-expanded"] });
    }
    sync();
  }

  function boot() {
    bindMenuClose();
    ensure();
    var pending = false;
    if ("MutationObserver" in window && document.body) {
      new MutationObserver(function () {
        if (pending || present()) return;
        pending = true;
        requestAnimationFrame(function () { pending = false; ensure(); });
      }).observe(document.body, { childList: true, subtree: true });
    }
    var tries = 0;
    var timer = setInterval(function () {
      ensure();
      if (++tries > 75) clearInterval(timer);
    }, 400);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
