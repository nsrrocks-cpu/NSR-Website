/* Google Analytics 4 — measurement id G-5T498MC9MQ.
   Self-hosted initializer so CSP script-src 'self' stays intact:
   the gtag.js library is loaded dynamically from googletagmanager.com
   (allowed in _headers), and the config call runs in this self-hosted file.
   No inline scripts, no 'unsafe-inline'. */
(function () {
  "use strict";
  var MEASUREMENT_ID = "G-5T498MC9MQ";
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", MEASUREMENT_ID, { send_page_view: true });
  var s = document.createElement("script");
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
  s.async = true;
  var first = document.getElementsByTagName("script")[0];
  first && first.parentNode && first.parentNode.insertBefore(s, first);
})();
