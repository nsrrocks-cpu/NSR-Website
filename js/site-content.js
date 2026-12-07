/* Site content: services, showreel, FAQ, footer year.
   This module populates the existing containers in index.html:
   #services-grid, #showreel-track, #faq-grid, #year. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SERVICES = [
  { num: "01", title: "Logo & Brand Identity", turnaround: "3–5 days", desc: "Memorable marks and complete identity systems that carry your brand across WhatsApp, Instagram, shopfronts and packaging.", points: ["2–3 original logo concepts", "Color palette & typography guide", "AI, SVG and PNG source files"] },
  { num: "02", title: "Graphic Design", turnaround: "2–4 days", desc: "Posters, banners, brochures and print-ready files that look sharp at any size.", points: ["Posters & event banners", "Brochures, flyers & menus", "Print-ready CMYK PDF"] },
  { num: "03", title: "Instagram Reels & Shorts", turnaround: "24–48 hours", desc: "Vertical 9:16 edits that hook in two seconds: tight cuts, kinetic captions, transitions and matching covers.", points: ["1080×1920 exports", "Hindi / English / Hinglish captions", "Custom cover frame"] },
  { num: "04", title: "YouTube Video Editing", turnaround: "2–4 days", desc: "YouTube long-form, brand films, colour grading and sound design — paced for retention and built to publish.", points: ["Retention-first edits", "Colour correction & grading", "Sound design & music mix"] },
  { num: "05", title: "Motion Graphics & Explainers", turnaround: "3–6 days", desc: "Animated titles, logo stings and clear explainer videos that make complex ideas easy.", points: ["Animated titles & lower thirds", "Logo animations", "Faceless explainers"] },
  { num: "06", title: "AI Video & Avatars", turnaround: "2–5 days", desc: "AI product shoots, AI ad videos, multilingual avatars and business chatbots.", points: ["AI product visuals", "AI spokesperson videos", "AI ad creatives"] },
  { num: "07", title: "Social Media Creative Packs", turnaround: "1–3 days", desc: "Scroll-stopping feeds, carousels, festival offers and thumbnails for Instagram and Facebook.", points: ["Feed posts & carousels", "Festival/offer creatives", "YouTube thumbnails"] },
  { num: "08", title: "Content for Doctors & Health Channels", turnaround: "2–4 days", desc: "Patient-friendly Hindi & English scripts, faceless explainers, medical B-roll and disclaimers.", points: ["Hindi/English scripts", "AI visuals & B-roll", "Disclaimer on every video"] },
  { num: "09", title: "Digital Marketing", turnaround: "Monthly", desc: "Social management, Meta ad creatives and a Reels calendar that keeps your brand in front of the right people.", points: ["Meta ad creative sets", "Monthly content calendar", "Reels strategy"] },
  { num: "10", title: "Website Design", turnaround: "5–10 days", desc: "Fast, mobile-first websites and landing pages that turn visitors into WhatsApp, calls and enquiries.", points: ["Mobile-first design", "WhatsApp lead integration", "SEO-ready markup"] }
];

const SHOWREEL = [
  { cat: "youtube", label: "YouTube · Ad film", title: "Fast Feed — commercial ad film", desc: "Brand film edit with colour grade and sound design.", img: "/media/yt-jAaJJNJX4sQ.jpg", alt: "Fast Feed ad film thumbnail" },
  { cat: "youtube", label: "YouTube · Launch film", title: "Zuflo Coin — ICO intro video", desc: "Product launch motion and title treatment.", img: "/media/yt-0amYzGUm5x8.jpg", alt: "Zuflo Coin ICO intro thumbnail" },
  { cat: "youtube", label: "YouTube · Promo", title: "Zuflo Coin — “Featured on CNBC” promo", desc: "Short-form promo cut for credibility and reach.", img: "/media/yt-QuRs4wb9I7w.jpg", alt: "Zuflo Coin CNBC promo thumbnail" },
  { cat: "reels", label: "Reels · Campaign", title: "SVHSPL — social reels series", desc: "Vertical 9:16 campaign reels for seed brand visibility.", img: "/media/social-reels.jpg", alt: "SVHSPL social media reels" },
  { cat: "logo", label: "Brand · Creatives", title: "Fabricare — brand creatives", desc: "Store and campaign visuals with a consistent identity.", img: "/media/fabricare.jpg", alt: "Fabricare brand creatives" },
  { cat: "logo", label: "Brand · Creatives", title: "Phoenix Aeronova — identity visuals", desc: "Aerospace brand creatives and launch visuals.", img: "/media/phoenix-aeronova.jpg", alt: "Phoenix Aeronova brand creatives" },
  { cat: "motion", label: "Motion · Brand film", title: "Cinematic colour-graded brand film", desc: "Narrative cut, colour grade and sound for a desert travel film.", img: "/media/pf-video-editing.jpg", alt: "Colour-graded desert travel film frames" },
  { cat: "ai", label: "AI · Health content", title: "Healthcare awareness videos", desc: "Clear Hindi/English explainers with AI B-roll and disclaimers.", img: "/media/pf-health-content.jpg", alt: "Healthcare awareness content frames" },
  { cat: "reels", label: "Reels · Clinic batch", title: "Seven clinic reels from raw footage", desc: "1080×1920 vertical edits with captions and audio cleanup.", img: "/media/cw_reels.jpg", alt: "Seven vertical Instagram reels" },
  { cat: "logo", label: "Logo · Exploration", title: "Logo & brand identity system", desc: "Vector master files from 2–3 distinct concepts.", img: "/media/cw_logo.jpg", alt: "Logo and brand identity design" }
];

const FAQS = [
  ["Do you work with clients outside India?", "Yes, worldwide and fully remote. Briefs go over WhatsApp, calls or email; raw files and finals move through Google Drive or WeTransfer. Calls are scheduled around your time zone."],
  ["How do you handle different time zones?", "You get updates in writing on WhatsApp or email while you are offline; any call is booked for a time that works for you. Work keeps moving across time zones during IST hours of 9:30 am to 6:10 pm."],
  ["Do you edit Hindi videos?", "Yes — editing, scripts, captions and voiceover in Hindi, English and Hinglish. Medical, kitchen, real-estate and clinic work all welcome."],
  ["What formats do you deliver?", "MP4 for YouTube, Reels and Shorts (1080×1920 and 4K/1080p); PNG, JPG, print-ready CMYK PDF and editable source files (AI, SVG) for design. Every ratio you need, in the formats you name."],
  ["Do you write scripts and use licensed music?", "Yes. Hindi and English scripts are written for you, and every edit uses royalty-free or properly licensed music. No copyrighted music on your published videos."],
  ["How much does video editing or design cost?", "Every project is quoted upfront after a short brief, based on length, style and deliverables. You see the price before any work starts. Send your idea to nsrrocks@gmail.com or use the quote form."],
  ["How fast is the turnaround?", "Reels and social creatives in 1–3 days (Reels typically 24–48 hours); logos in 3–5 days; longer YouTube videos in 3–7 days. Urgent slots often possible."],
  ["Can you handle bulk monthly Reels, Shorts, and channel branding?", "Yes — monthly retainers cover bulk Reels and Shorts, matching YouTube thumbnails, channel banners, logos and social templates as one unified brand."],
  ["Can you make content for my clinic, hospital or doctor practice?", "Yes — patient-friendly Hindi & English health explainers, reels, social posts and faceless videos, with medical disclaimers on every upload."],
  ["What if I need changes after delivery?", "Revision rounds are included on every project. Send one consolidated list of changes per round; the number of rounds is agreed before work begins."]
];

function renderServices() {
  const grid = $("#services-grid"); if (!grid) return;
  grid.innerHTML = SERVICES.map((s) => `<article class="service-card reveal">
    <span class="service-num">${s.num} · ${esc(s.turnaround)}</span>
    <h3>${esc(s.title)}</h3>
    <p>${esc(s.desc)}</p>
    <ul class="ncw-service-points">${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
    <div class="service-links"><button type="button" class="btn btn--primary btn--small" data-select-service="${esc(s.title)}">Select &amp; Brief</button><a href="#services">Turnaround: ${esc(s.turnaround)}</a></div>
  </article>`).join("");
  $$("[data-select-service]", grid).forEach((btn) => btn.addEventListener("click", () => {
    const select = $("#quote-form select[name='service']");
    const wanted = btn.dataset.selectService;
    if (select) {
      const match = [...select.options].find((o) => o.textContent.trim().toLowerCase() === wanted.toLowerCase() || wanted.toLowerCase().includes(o.textContent.trim().toLowerCase()) || o.textContent.trim().toLowerCase().includes(wanted.toLowerCase().split(" ")[0]));
      if (match) select.value = match.value || match.textContent;
    }
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
  }));
}

function renderShowreel() {
  const track = $("#showreel-track"); if (!track) return;
  track.innerHTML = SHOWREEL.map((item) => `<article class="showreel-panel" data-cat="${item.cat}">
    <img class="showreel-media" src="${item.img}" alt="${esc(item.alt)}" loading="lazy">
    <div class="showreel-info"><span class="cat">${esc(item.label)}</span><h3>${esc(item.title)}</h3><p>${esc(item.desc)}</p></div>
  </article>`).join("");
  const step = () => (track.querySelector(".showreel-panel")?.offsetWidth || 300) + 16;
  $("#showreel-prev")?.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
  $("#showreel-next")?.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
}

function filterShowreel(cat) {
  const panels = $$("#showreel-track .showreel-panel");
  panels.forEach((p) => { p.style.display = cat === "all" || p.dataset.cat === cat ? "" : "none"; });
  $("#showreel-track")?.scrollTo({ left: 0, behavior: "smooth" });
}

function renderFaqs() {
  const grid = $("#faq-grid"); if (!grid) return;
  grid.innerHTML = FAQS.map(([q, a]) => `<details class="faq-item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("");
  const search = $("#faq-search");
  if (search && !search.dataset.bound) {
    search.dataset.bound = "1";
    search.addEventListener("input", () => {
      const q = search.value.trim().toLowerCase();
      $$(".faq-item", grid).forEach((item) => { item.style.display = !q || item.textContent.toLowerCase().includes(q) ? "" : "none"; });
    });
  }
}

function observeReveals(scope = document) {
  const els = $$(".reveal:not(.revealed)", scope); if (!els.length) return;
  if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("revealed")); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("revealed"); io.unobserve(e.target); } }), { threshold: 0.08, rootMargin: "0px 0px -60px 0px" });
  els.forEach((e) => io.observe(e));
}

function initSiteContent() {
  renderServices(); renderShowreel(); renderFaqs(); observeReveals();
  const year = $("#year"); if (year) year.textContent = new Date().getFullYear();
}

window.CWShowreel = { filterShowreel, items: SHOWREEL };
window.CWServices = { services: SERVICES, faqs: FAQS };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSiteContent, { once: true }); else initSiteContent();
