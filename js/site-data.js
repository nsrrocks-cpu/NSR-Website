/* Single source of truth loader (data/site.json). Progressive enhancement:
   static HTML already carries the final values, so nothing breaks if fetch fails. */
(function () {
  "use strict";
  var DEFAULT = {
    studio: {
      name: "Natwar Rathore Creative World",
      location: "Studio base: Hisar, India · Working worldwide",
      email: "nsrrocks@gmail.com",
      phone: "+91 92411 11191",
      whatsapp: "919241111191"
    },
    stats: { experience: "10+", projects: "140+", brands: "20+", turnaround: "3–5 days" },
    turnaround: { reels: "24–48h", branding: "3–5 days", youtube: "3–7 days", film: "project-quoted", websites: "project-quoted" },
    nav: [
      { id: "work", label: "Work", href: "/#work" },
      { id: "services", label: "Disciplines", href: "/#disciplines" },
      { id: "tools", label: "Free Tools", href: "/tools/" },
      { id: "lab", label: "Creator Lab", href: "/#lab" },
      { id: "faq", label: "FAQ", href: "/#faq" }
    ],
    contact: { brief: "/#configure", whatsappText: "Hi Natwar, I visited Natwar Creative World and want a logo & brand identity package quote. I'm in [UK / US / Australia / UAE]." }
  };

  function apply(data) {
    window.NCWSite = data;
    var statMap = data.stats || DEFAULT.stats;
    Object.keys(statMap).forEach(function (key) {
      document.querySelectorAll('[data-site="' + key + '"]').forEach(function (el) { el.textContent = statMap[key]; });
    });
    var turnMap = data.turnaround || DEFAULT.turnaround;
    Object.keys(turnMap).forEach(function (key) {
      document.querySelectorAll('[data-turnaround="' + key + '"]').forEach(function (el) { el.textContent = turnMap[key]; });
    });

    var navMap = {};
    (data.nav || DEFAULT.nav).forEach(function (item) { navMap[item.id] = item.href; });
    if (window.location.pathname !== "/index.html") {
      document.querySelectorAll("[data-nav]").forEach(function (a) {
        var href = navMap[a.getAttribute("data-nav")];
        if (href) a.setAttribute("href", href);
      });
    }

    var wa = (data.studio && data.studio.whatsapp) || DEFAULT.studio.whatsapp;
    document.querySelectorAll("[data-wa]").forEach(function (a) {
      var text = a.getAttribute("data-wa-text") || (data.contact && data.contact.whatsappText) || DEFAULT.contact.whatsappText;
      a.setAttribute("href", "https://wa.me/" + wa + "?text=" + encodeURIComponent(text));
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
    /* Normalise any other WhatsApp href to the canonical number. */
    document.querySelectorAll('a[href*="wa.me/"]:not([data-wa])').forEach(function (a) {
      a.setAttribute("href", a.getAttribute("href").replace(/wa\.me\/\d+/, "wa.me/" + wa));
    });

    var email = (data.studio && data.studio.email) || DEFAULT.studio.email;
    document.querySelectorAll("[data-site-email]").forEach(function (a) {
      a.setAttribute("href", "mailto:" + email);
      if (/\S+@\S+/.test(a.textContent)) a.textContent = email;
    });
    var loc = (data.studio && data.studio.location) || DEFAULT.studio.location;
    document.querySelectorAll("[data-site-location]").forEach(function (el) { el.textContent = loc; });
  }

  apply(DEFAULT);
  fetch("/data/site.json", { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) { if (data) apply(data); })
    .catch(function () { /* static defaults already applied */ });
})();
