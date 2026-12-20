/* ==========================================================================
   site-nav.js — the mobile navigation the five content pages were missing.

   /tools/ /blog/ /frames/  /privacy/ all hide their <nav> on small
   screens and none of them had a menu button, so on a phone the only way
   out was the logo. This builds a drawer from the header's own <nav> (one
   source of truth for the links), wires a burger into the header row, and
   handles Escape, scrim click, focus return and scroll lock.

   CSP-safe: no inline script, no inline handler attributes, script-src 'self'.
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;
  var header = doc.querySelector("header");
  if (!header) return;

  var row = header.firstElementChild;
  var nav = header.querySelector("nav");
  if (!row || !nav) return;

  var links = Array.prototype.slice.call(nav.querySelectorAll("a"));
  if (!links.length) return;

  var cta = header.querySelector("[data-site-cta]");

  doc.documentElement.classList.add("js-nav");

  /* ---------- burger ---------- */
  var burger = doc.createElement("button");
  burger.type = "button";
  burger.className = "site-burger";
  burger.setAttribute("aria-expanded", "false");
  burger.setAttribute("aria-controls", "site-drawer");
  burger.setAttribute("aria-label", "Open menu");
  burger.innerHTML = "<span></span><span></span>";
  row.appendChild(burger);

  /* ---------- drawer ---------- */
  var drawer = doc.createElement("div");
  drawer.className = "site-drawer";
  drawer.id = "site-drawer";
  drawer.setAttribute("role", "dialog");
  drawer.setAttribute("aria-modal", "true");
  drawer.setAttribute("aria-label", "Site navigation");
  drawer.hidden = true;

  var scrim = doc.createElement("button");
  scrim.type = "button";
  scrim.className = "site-drawer__scrim";
  scrim.setAttribute("aria-label", "Close menu");

  var panel = doc.createElement("div");
  panel.className = "site-drawer__panel";

  var top = doc.createElement("div");
  top.className = "site-drawer__top";

  var title = doc.createElement("span");
  title.className = "site-drawer__title";
  title.textContent = "Natwar Creative World";

  var close = doc.createElement("button");
  close.type = "button";
  close.className = "site-drawer__close";
  close.setAttribute("aria-label", "Close menu");
  close.innerHTML = "&times;";

  top.appendChild(title);
  top.appendChild(close);

  var eyebrow = doc.createElement("p");
  eyebrow.className = "site-drawer__eyebrow";
  eyebrow.textContent = "Navigation";

  var list = doc.createElement("nav");
  list.className = "site-drawer__nav";
  list.setAttribute("aria-label", "Mobile");
  links.forEach(function (a) {
    var clone = a.cloneNode(true);
    clone.removeAttribute("data-nav");
    list.appendChild(clone);
  });

  panel.appendChild(top);
  panel.appendChild(eyebrow);
  panel.appendChild(list);

  if (cta) {
    var ctaClone = cta.cloneNode(true);
    ctaClone.className = "site-drawer__cta";
    ctaClone.removeAttribute("data-site-cta");
    ctaClone.removeAttribute("target");
    ctaClone.removeAttribute("rel");
    panel.appendChild(ctaClone);
  }

  var meta = doc.createElement("p");
  meta.className = "site-drawer__meta";
  meta.textContent = "Logo & identity studio · Working worldwide";
  panel.appendChild(meta);

  drawer.appendChild(scrim);
  drawer.appendChild(panel);
  doc.body.appendChild(drawer);

  /* ---------- open / close ---------- */
  var open = false;

  function setOpen(next) {
    if (open === next) return;
    open = next;
    drawer.hidden = !next;
    burger.setAttribute("aria-expanded", next ? "true" : "false");
    burger.setAttribute("aria-label", next ? "Close menu" : "Open menu");
    doc.body.classList.toggle("nav-open", next);
    if (next) {
      close.focus();
    } else {
      burger.focus();
    }
  }

  burger.addEventListener("click", function () { setOpen(!open); });
  scrim.addEventListener("click", function () { setOpen(false); });
  close.addEventListener("click", function () { setOpen(false); });

  drawer.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.key !== "Tab") return;
    /* keep Tab inside the drawer while it is modal */
    var focusable = drawer.querySelectorAll("a[href], button:not([disabled])");
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey && doc.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && doc.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  /* Close when a drawer link is followed (same-page anchors included). */
  list.addEventListener("click", function (e) {
    if (e.target && e.target.closest("a")) setOpen(false);
  });

  /* Once the burger itself is hidden the page's real nav is back on screen,
     so drop the modal state instead of leaving a drawer over the desktop UI. */
  var resizePending = false;
  window.addEventListener("resize", function () {
    if (!open || resizePending) return;
    resizePending = true;
    window.requestAnimationFrame(function () {
      resizePending = false;
      if (open && window.getComputedStyle(burger).display === "none") setOpen(false);
    });
  });
})();
