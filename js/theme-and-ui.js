/* ==========================================================================
   Creative World — Theme & UI layer
   Day/Night toggle, localStorage persistence, mobile nav, scroll reveals,
   swipeable showreel, bottom dock, back-to-top, scroll progress.
   ========================================================================== */

/* ---------- Theme system ---------- */
const THEME_KEY = "cw-theme";
const root = document.documentElement;
const themeToggle = document.getElementById("theme-toggle");
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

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
      "— Sent from natwar-creative-world website (nothing is stored)",
    ].join("\n");

    const url =
      "https://wa.me/919241111191?text=" + encodeURIComponent(lines);
    window.open(url, "_blank", "noopener");
  });
}

/* ---------- Expose init for other modules ---------- */
window.CWUI = { initTheme, setTheme, getTheme: () => root.getAttribute("data-theme") };

initTheme();
