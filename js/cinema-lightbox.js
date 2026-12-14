/* Cinema Lightbox — opened by [data-cinema-open] triggers; closes via the
   close button, backdrop click, or Escape. */
(function () {
  "use strict";
  var modal = document.getElementById("cinema-lightbox");
  if (!modal) return;
  var openBtns = document.querySelectorAll("[data-cinema-open]");
  var closeBtn = document.getElementById("cinema-lightbox-close");
  var frame = document.getElementById("cinema-lightbox__video");
  var src = frame ? frame.getAttribute("src") : "";
  var lastFocus = null;

  function open() {
    lastFocus = document.activeElement;
    if (frame && src && !frame.getAttribute("src")) frame.setAttribute("src", src);
    modal.hidden = false;
    document.body.classList.add("cinema-lightbox-open");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function close() {
    modal.hidden = true;
    document.body.classList.remove("cinema-lightbox-open");
    if (frame) frame.setAttribute("src", "");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  // Don't autoplay on load while hidden.
  if (frame) frame.setAttribute("src", "");

  Array.prototype.forEach.call(openBtns, function (btn) {
    btn.addEventListener("click", open);
  });
  if (closeBtn) closeBtn.addEventListener("click", close);
  modal.addEventListener("click", function (e) {
    if (e.target === modal || e.target.classList.contains("cinema-lightbox__backdrop")) close();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) close();
  });
})();
