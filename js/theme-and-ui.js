/* ==========================================================================
   Natwar Rathore Creative World — Theme & UI layer
   Day/Night toggle, localStorage persistence, mobile nav, scroll reveals,
   swipeable showreel, bottom dock, back-to-top, scroll progress.
   ========================================================================== */

/* ---------- Theme system ---------- */
const THEME_KEY = "nrcw-theme";
const root = document.documentElement;
const themeToggle = document.getElementById("theme-toggle");
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

/* Dynamic document title / description for deep-linked tools and articles */
const BASE_TITLE = document.title || "Natwar Rathore Creative World";
const BASE_DESC = document.querySelector('meta[name="description"]')?.getAttribute("content") || "";
window.CWMeta = {
  set(title, desc) {
    try { document.title = title; } catch (e) { /* ignore */ }
    try { const m = document.querySelector('meta[name="description"]'); if (m && desc) m.setAttribute("content", desc); } catch (e) { /* ignore */ }
  },
  reset() {
    try { document.title = BASE_TITLE; } catch (e) { /* ignore */ }
    try { const m = document.querySelector('meta[name="description"]'); if (m && BASE_DESC) m.setAttribute("content", BASE_DESC); } catch (e) { /* ignore */ }
  }
};

function getSavedTheme() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch (e) {
    return null;
  }
}

function setTheme(theme) {
  root.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    // ignore quota errors
  }
  const pressed = theme === "dark";
  themeToggle.setAttribute("aria-pressed", String(pressed));
  try { window.dispatchEvent(new CustomEvent("cw:themechange", { detail: { theme } })); } catch (e) { /* older browsers */ }
}

function initTheme() {
  const saved = getSavedTheme();
  if (saved === "light" || saved === "dark") {
    setTheme(saved);
  } else if (systemDark.matches) {
    setTheme("dark");
  } else {
    setTheme("light");
  }
}

themeToggle.addEventListener("click", () => {
  const current = root.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  setTheme(next);
});

systemDark.addEventListener("change", (e) => {
  if (!getSavedTheme()) {
    setTheme(e.matches ? "dark" : "light");
  }
});

/* ---------- Mobile nav ---------- */
const navBtn = document.getElementById("nav-menu-btn");
const mobileClose = document.getElementById("mobile-close");
const mobileDrawer = document.getElementById("mobile-drawer");

function closeDrawer() {
  navBtn.setAttribute("aria-expanded", "false");
  mobileDrawer.hidden = true;
}

navBtn.addEventListener("click", () => {
  const open = navBtn.getAttribute("aria-expanded") === "true";
  navBtn.setAttribute("aria-expanded", String(!open));
  mobileDrawer.hidden = open;
});

mobileClose.addEventListener("click", closeDrawer);

mobileDrawer.querySelectorAll("a").forEach((a) => {
  a.addEventListener("click", closeDrawer);
});

/* Close drawer on Escape */
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !mobileDrawer.hidden) {
    closeDrawer();
  }
});

/* ---------- Header shadow on scroll ---------- */
const header = document.getElementById("site-header");
window.addEventListener(
  "scroll",
  () => {
    header.classList.toggle("scrolled", window.scrollY > 10);
  },
  { passive: true }
);

/* ---------- Scroll progress ---------- */
const progress = document.getElementById("scroll-progress");
window.addEventListener(
  "scroll",
  () => {
    const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
    const height =
      document.documentElement.scrollHeight -
      document.documentElement.clientHeight;
    const scrolled = height ? (winScroll / height) * 100 : 0;
    progress.style.transform = `scalex(${scrolled / 100})`;
  },
  { passive: true }
);

/* ---------- Back to top ---------- */
const backToTop = document.getElementById("back-to-top");
window.addEventListener(
  "scroll",
  () => {
    if (window.scrollY > 400) {
      backToTop.classList.add("visible");
    } else {
      backToTop.classList.remove("visible");
    }
  },
  { passive: true }
);

backToTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------- Scroll reveals (IntersectionObserver) ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("revealed");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1, rootMargin: "0px 0px -80px 0px" }
);

document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = i * 70 + "ms";
  revealObserver.observe(el);
});

/* ---------- Swipeable / draggable showreel ---------- */
const track = document.getElementById("showreel-track");
const chips = document.querySelectorAll(".showreel-controls .chip");
let isDown = false;
let startX = 0;
let scrollLeft = 0;

if (track) {
  const startDrag = (pageX) => {
    isDown = true;
    startX = pageX - track.offsetLeft;
    scrollLeft = track.scrollLeft;
    track.style.scrollBehavior = "auto";
  };
  const moveDrag = (pageX) => {
    if (!isDown) return;
    const x = pageX - track.offsetLeft;
    const walk = (x - startX) * 1.5;
    track.scrollLeft = scrollLeft - walk;
  };
  const endDrag = () => {
    isDown = false;
    track.style.scrollBehavior = "smooth";
  };

  track.addEventListener("mousedown", (e) => startDrag(e.pageX));
  track.addEventListener("touchstart", (e) => startDrag(e.touches[0].pageX), {
    passive: false,
  });
  window.addEventListener("mousemove", (e) => moveDrag(e.pageX));
  track.addEventListener("touchmove", (e) => moveDrag(e.touches[0].pageX), {
    passive: false,
  });
  window.addEventListener("mouseup", endDrag);
  track.addEventListener("touchend", endDrag);
}

/* Filter chips */
chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    chips.forEach((c) => c.classList.remove("chip--active"));
    chip.classList.add("chip--active");
    const filter = chip.getAttribute("data-filter");
    if (window.CWShowreel) {
      window.CWShowreel.filterShowreel(filter);
    }
  });
});

/* ---------- Quote form -> WhatsApp ---------- */
const quoteForm = document.getElementById("quote-form");
if (quoteForm) {
  quoteForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(quoteForm);
    const lines = [
      "Hi Natwar, I'd like a free quote.",
      "",
      `Name: ${data.get("name") || "—"}`,
      `City/Country: ${data.get("city") || "—"}`,
      `Service: ${data.get("service") || "—"}`,
      `Budget: ${data.get("budget") || "Prefer not to say"}`,
      `Timeline: ${data.get("deadline") || "—"}`,
      "",
      "Brief:",
      data.get("brief") || "—",
      "",
      "— Sent from natwarrathore.in (nothing is stored)",
    ].join("\n");

    const url =
      "https://wa.me/919241111191?text=" + encodeURIComponent(lines);
    window.open(url, "_blank", "noopener");
  });
}

/* ---------- Expose init for other modules ---------- */
window.CWUI = { initTheme, setTheme, getTheme: () => root.getAttribute("data-theme") };

initTheme();

/* ---------- Guaranteed image fallback (no broken images, ever) ---------- */
function brandFallback(label = "Natwar Rathore Creative World") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" role="img" aria-label="${label}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1E78FF"/><stop offset=".52" stop-color="#6C3CE9"/><stop offset="1" stop-color="#D41EE8"/>
    </linearGradient></defs>
    <rect width="960" height="600" fill="url(#g)"/>
    <circle cx="150" cy="110" r="120" fill="rgba(255,255,255,.10)"/>
    <circle cx="850" cy="520" r="180" fill="rgba(255,255,255,.08)"/>
    <g fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" transform="translate(360 190) skewX(-9)">
      <path d="M12 38 V10 L30 38 V10"/><path d="M30 10 H39 C47 10 49 16.5 43 20.5 C40 22.4 35 22.5 31.5 22.5 M39 22.5 L47.5 38"/>
    </g>
    <text x="480" y="400" text-anchor="middle" fill="#fff" font-family="Sora, Arial, sans-serif" font-size="34" font-weight="700">${label}</text>
    <text x="480" y="444" text-anchor="middle" fill="rgba(255,255,255,.78)" font-family="Sora, Arial, sans-serif" font-size="18" letter-spacing="4">HISAR · INDIA → WORLDWIDE</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function applyImageFallback(img) {
  if (!img || img.tagName !== "IMG" || img.dataset.fallbackApplied === "1") return;
  img.dataset.fallbackApplied = "1";
  const label = img.dataset.fallbackLabel || img.alt || "Natwar Rathore Creative World";
  img.src = brandFallback(label.slice(0, 64));
  img.removeAttribute("srcset");
}

document.addEventListener("error", (event) => applyImageFallback(event.target), true);

function sweepBrokenImages(scope = document) {
  scope.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0) applyImageFallback(img);
  });
}
document.addEventListener("DOMContentLoaded", () => sweepBrokenImages(), { once: true });
window.addEventListener("load", () => sweepBrokenImages(), { once: true });
setTimeout(() => sweepBrokenImages(), 2500);

/* ---------- Bento stage 3D tilt & parallax ---------- */
const bentoStage = document.getElementById("bento-stage");
const heroVisual = bentoStage?.closest(".hero-visual");
if (bentoStage && heroVisual && window.matchMedia("(hover: hover) and (pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let raf = 0;
  let tx = 0, ty = 0;
  const apply = () => {
    raf = 0;
    const rx = (-ty * 7).toFixed(2);
    const ry = (tx * 9).toFixed(2);
    bentoStage.style.setProperty("--rx", rx + "deg");
    bentoStage.style.setProperty("--ry", ry + "deg");
    bentoStage.querySelectorAll(".bento-tile").forEach((tile) => {
      const depth = Number(tile.dataset.depth || 10);
      tile.style.transform = `translateZ(${depth}px) translate(${tx * 7}px, ${ty * 5}px)`;
    });
  };
  heroVisual.addEventListener("pointermove", (e) => {
    const r = heroVisual.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width - 0.5;
    ty = (e.clientY - r.top) / r.height - 0.5;
    if (!raf) raf = requestAnimationFrame(apply);
  });
  heroVisual.addEventListener("pointerleave", () => {
    tx = 0; ty = 0;
    if (!raf) raf = requestAnimationFrame(apply);
  });
}

/* ---------- Case-study deep link ---------- */
if (location.hash.startsWith("#case-") && window.CWCaseStudies) {
  setTimeout(() => window.CWCaseStudies.open(location.hash.slice(6)), 300);
}
