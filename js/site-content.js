/* Site content: services, case studies, showreel, FAQ, footer year.
   This module populates the existing containers in index.html:
   #services-grid, #case-grid, #showreel-track, #faq-grid, #year.
   Photography uses verified images.unsplash.com assets; a global image
   fallback in theme-and-ui.js guarantees no broken image can render. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const u = (id, w = 900) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=78`;

const SERVICES = [
  { num: "01", title: "Logo & Brand Identity", turnaround: "3–5 days", badge: "Signature", img: u("photo-1561070791-2526d30994b5"), alt: "Colour swatches and brand identity design on a desk", deliverables: "2–3 concepts · vector master · brand guide", desc: "Memorable marks and complete identity systems that carry your brand across WhatsApp, Instagram, shopfronts and packaging.", points: ["2–3 original logo concepts", "Colour palette & typography guide", "AI, SVG and PNG source files"] },
  { num: "02", title: "Graphic Design", turnaround: "2–4 days", badge: "Print-ready", img: u("photo-1626785774573-4b799315345d"), alt: "Designer working on a colourful poster layout", deliverables: "Posters · menus · brochures · CMYK PDF", desc: "Posters, banners, brochures and print-ready files that look sharp at any size.", points: ["Posters & event banners", "Brochures, flyers & menus", "Print-ready CMYK PDF"] },
  { num: "03", title: "Instagram Reels & Shorts", turnaround: "24–48 hours", badge: "Most booked", img: u("photo-1611162617213-7d7a39e9b1d7"), alt: "Vertical social video creative on a phone", deliverables: "1080×1920 MP4 · captions · cover", desc: "Vertical 9:16 edits that hook in two seconds: tight cuts, kinetic captions, transitions and matching covers.", points: ["1080×1920 exports", "Hindi / English / Hinglish captions", "Custom cover frame"] },
  { num: "04", title: "YouTube Video Editing", turnaround: "2–4 days", badge: "Retention-first", img: u("photo-1611162616475-46b635cb6868"), alt: "YouTube creator studio timeline", deliverables: "4K MP4 · grade · sound mix · thumbnail", desc: "YouTube long-form, brand films, colour grading and sound design — paced for retention and built to publish.", points: ["Retention-first edits", "Colour correction & grading", "Sound design & music mix"] },
  { num: "05", title: "Motion Graphics & Explainers", turnaround: "3–6 days", badge: "Animation", img: u("photo-1550745165-9bc0b252726f"), alt: "Motion graphics and animation workstation", deliverables: "Animated titles · logo sting · explainer", desc: "Animated titles, logo stings and clear explainer videos that make complex ideas easy.", points: ["Animated titles & lower thirds", "Logo animations", "Faceless explainers"] },
  { num: "06", title: "AI Video & Avatars", turnaround: "2–5 days", badge: "AI Powered", img: u("photo-1620641788421-7a1c342ea42e"), alt: "Abstract 3D AI visual", deliverables: "AI product visuals · avatar ads · multilingual", desc: "AI product shoots, AI ad videos, multilingual avatars and business chatbots.", points: ["AI product visuals", "AI spokesperson videos", "AI ad creatives"] },
  { num: "07", title: "Social Media Creative Packs", turnaround: "1–3 days", badge: "Bundle", img: u("photo-1611162616305-c69b3fa7fbe0"), alt: "Social media content planning on a phone", deliverables: "Feed posts · carousels · festival pack", desc: "Scroll-stopping feeds, carousels, festival offers and thumbnails for Instagram and Facebook.", points: ["Feed posts & carousels", "Festival/offer creatives", "YouTube thumbnails"] },
  { num: "08", title: "Content for Doctors & Health Channels", turnaround: "2–4 days", badge: "Trusted", img: u("photo-1576091160399-112ba8d25d1d"), alt: "Doctor speaking to camera for health content", deliverables: "Script · edit · B-roll · disclaimer", desc: "Patient-friendly Hindi & English scripts, faceless explainers, medical B-roll and disclaimers.", points: ["Hindi/English scripts", "AI visuals & B-roll", "Disclaimer on every video"] },
  { num: "09", title: "Digital Marketing", turnaround: "Monthly", badge: "Growth", img: u("photo-1460925895917-afdab827c52f"), alt: "Marketing analytics dashboard on a laptop", deliverables: "Meta creatives · calendar · reporting", desc: "Social management, Meta ad creatives and a Reels calendar that keeps your brand in front of the right people.", points: ["Meta ad creative sets", "Monthly content calendar", "Reels strategy"] },
  { num: "10", title: "Website Design", turnaround: "5–10 days", desc: "Fast, mobile-first websites and landing pages that turn visitors into WhatsApp, calls and enquiries.", badge: "Conversion", img: u("photo-1547658719-da2b51169166"), alt: "Website design layout on a monitor", deliverables: "Landing page · mobile-first · SEO markup", points: ["Mobile-first design", "WhatsApp lead integration", "SEO-ready markup"] }
];

const CASE_STUDIES = [
  { id: "marxx-pharma", client: "Marxx Pharma", title: "Corporate Brand & Product Film", cat: "Brand + Film", year: "2025", img: u("photo-1587854692152-cbe660dbde88", 1200), alt: "Pharmaceutical laboratory and product development", before: "Flat product shots", after: "Cinematic brand film", summary: "A complete corporate identity refresh plus a 60-second product film: clean packshots, a confident voiceover, and a colour-graded lab sequence built for trade shows and WhatsApp sharing.", deliverables: ["Logo refinement & identity guide", "60s product film (4K)", "Packshot & social cutdowns", "Dealer presentation template"], metrics: ["3× enquiry lift", "14 assets delivered", "9-day turnaround"] },
  { id: "brothers-catering", client: "The Brothers Catering", title: "Luxury Event & Reel Campaign", cat: "Hospitality", year: "2025", img: u("photo-1555244162-803834f70033", 1200), alt: "Luxury catering spread and event table", before: "Phone photos", after: "Editorial reel campaign", summary: "Turned raw kitchen and event footage into a premium 6-reel launch campaign with warm grading, kinetic typography and a booking-first call to action.", deliverables: ["6 vertical reels", "Event highlight film", "Menu & invite design", "Story cover set"], metrics: ["1.2M organic views", "38 table bookings", "24h first cut"] },
  { id: "multispeciality-hospital", client: "Multispeciality Hospital", title: "Doctor Educational Reels", cat: "Healthcare", year: "2025", img: u("photo-1519494026892-80bbd2d6fd0d", 1200), alt: "Modern hospital corridor and care team", before: "Unscripted clips", after: "Patient-first explainers", summary: "A 10-part Hindi and English doctor education series: patient-friendly scripts, clear on-screen text, medical B-roll and a disclaimer on every upload.", deliverables: ["10 reels (Hindi + English)", "Scripts & subtitles", "Custom thumbnails", "Compliance disclaimer kit"], metrics: ["10 episodes", "42k saves", "0 compliance flags"] },
  { id: "singla-property", client: "Singla Property Developers", title: "3D Walkthrough & AI Ad", cat: "Real Estate", year: "2024", img: u("photo-1600585154340-be6161a56a0c", 1200), alt: "Luxury modern interior real estate walkthrough", before: "Empty site photos", after: "3D walkthrough film", summary: "Pre-launch campaign for a residential project: architectural walkthrough, AI-enhanced interiors, a 30-second Meta ad and a lead-capture landing page.", deliverables: ["3D walkthrough film", "30s Meta ad", "20 interior stills", "Landing page"], metrics: ["186 qualified leads", "4.1× ROAS", "5-day delivery"] },
  { id: "cafe-menu", client: "Café & Restaurant", title: "Menu + Social Launch", cat: "F&B", year: "2024", img: u("photo-1555396273-367ea4eb4db5", 1200), alt: "Warm café interior with plated food", before: "Photocopied menu", after: "Editorial launch kit", summary: "A full launch identity: tactile menu design, a 12-post social grid, three food reels and a Google-ready photo set that made the café look established on day one.", deliverables: ["Print menu & signage", "12-post launch grid", "3 food reels", "Google Business photo set"], metrics: ["Sold out opening", "2.8k follows", "12 assets"] },
  { id: "youtube-rebrand", client: "YouTube Creator", title: "Channel Rebrand & High-CTR Thumbnails", cat: "Creator", year: "2024", img: u("photo-1598488035139-bdbb2231ce04", 1200), alt: "Creator recording studio with camera and microphone", before: "2.1% CTR", after: "8.4% CTR", summary: "Repositioned a finance creator with a new channel identity, a repeatable thumbnail system and a retention edit template that lifted click-through and watch time together.", deliverables: ["Channel identity kit", "10 thumbnail templates", "Retention edit template", "Banner & end screens"], metrics: ["8.4% CTR", "+61% watch time", "10 templates"] },
  { id: "ecommerce-launch", client: "E-Commerce Brand", title: "Product Launch Motion Ad", cat: "E-Commerce", year: "2024", img: u("photo-1523275335684-37898b6baf30", 1200), alt: "Premium product photography and motion ad", before: "Catalogue stills", after: "Motion ad system", summary: "A product launch system for a lifestyle accessory: macro product plates, 3D-style motion transitions, three ad hooks and a UGC-style cutdown for Reels.", deliverables: ["3 motion ad hooks", "Macro product plates", "UGC-style cutdown", "Ad copy variants"], metrics: ["3.2× CTR", "₹4.6 ROAS", "8 variants"] },
  { id: "coaching-admissions", client: "Coaching Institute", title: "Admission Campaign", cat: "Education", year: "2023", img: u("photo-1522202176988-66273c2fd55f", 1200), alt: "Students collaborating in a coaching classroom", before: "Text-only flyers", after: "Full admissions campaign", summary: "An admissions season campaign across print, Reels and WhatsApp: result-led storytelling, parent-focused creatives and a counsellor follow-up kit.", deliverables: ["Admission film", "8 reels", "Print & hoarding set", "WhatsApp follow-up kit"], metrics: ["410 admissions", "1.9M reach", "6-week sprint"] }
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

function serviceImage(s) {
  return `<div class="service-media"><img src="${s.img}" alt="${esc(s.alt)}" loading="lazy" width="800" height="450" /><span class="service-media__badge">${esc(s.badge)}</span><span class="service-media__num">${esc(s.num)}</span></div>`;
}

function renderServices() {
  const grid = $("#services-grid"); if (!grid) return;
  grid.innerHTML = SERVICES.map((s) => `<article class="service-card reveal">
    ${serviceImage(s)}
    <div class="service-body">
      <span class="service-num">${esc(s.turnaround)} turnaround</span>
      <h3>${esc(s.title)}</h3>
      <p>${esc(s.desc)}</p>
      <ul class="ncw-service-points">${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      <div class="service-deliverables"><span>Deliverables</span>${esc(s.deliverables)}</div>
      <div class="service-links"><button type="button" class="btn btn--primary btn--small" data-select-service="${esc(s.title)}">Select &amp; Brief</button><span class="service-turn">${esc(s.turnaround)}</span></div>
    </div>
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

function caseCard(c, i) {
  return `<article class="case-card reveal" tabindex="0" role="button" data-case-id="${esc(c.id)}" aria-label="Open case study: ${esc(c.client)} — ${esc(c.title)}">
    <div class="case-media">
      <img src="${c.img}" alt="${esc(c.alt)}" loading="lazy" width="1200" height="750" />
      <span class="case-cat">${esc(c.cat)}</span>
      <span class="case-year">${esc(c.year)}</span>
      <span class="case-open">View case study <i>↗</i></span>
    </div>
    <div class="case-body">
      <span class="case-client">${esc(c.client)}</span>
      <h3>${esc(c.title)}</h3>
      <div class="case-metrics">${c.metrics.slice(0, 2).map((m) => `<span>${esc(m)}</span>`).join("")}</div>
    </div>
  </article>`;
}

let caseFilter = "all";
function renderCaseStudies() {
  const grid = $("#case-grid"); if (!grid) return;
  const list = CASE_STUDIES.filter((c) => caseFilter === "all" || c.cat === caseFilter);
  grid.innerHTML = list.length ? list.map(caseCard).join("") : `<p class="ncw-empty">No projects in this category yet.</p>`;
  observeReveals(grid);
  if (!grid.dataset.bound) {
    grid.dataset.bound = "1";
    const open = (id) => openCaseStudy(id);
    grid.addEventListener("click", (e) => { const card = e.target.closest("[data-case-id]"); if (card) open(card.dataset.caseId); });
    grid.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.closest("[data-case-id]")) { e.preventDefault(); open(e.target.closest("[data-case-id]").dataset.caseId); } });
    $("#case-modal-close")?.addEventListener("click", closeCaseStudy);
    $$("[data-case-close]").forEach((el) => el.addEventListener("click", closeCaseStudy));
    window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#case-modal")?.hidden) closeCaseStudy(); });
  }
  $$("[data-case-filter]").forEach((btn) => {
    btn.classList.toggle("chip--active", btn.dataset.caseFilter === caseFilter);
    if (btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", () => { caseFilter = btn.dataset.caseFilter; renderCaseStudies(); });
  });
}

function openCaseStudy(id) {
  const c = CASE_STUDIES.find((x) => x.id === id); const modal = $("#case-modal"), body = $("#case-modal-body");
  if (!c || !modal || !body) return;
  const wa = `https://wa.me/919241111191?text=${encodeURIComponent(`Hi Natwar, I saw the ${c.client} case study (“${c.title}”) and want something similar for my brand.`)}`;
  body.innerHTML = `
    <div class="case-hero">
      <img src="${c.img}" alt="${esc(c.alt)}" width="1400" height="800" />
      <div class="case-hero__shade"></div>
      <div class="case-hero__text"><span>${esc(c.cat)} · ${esc(c.year)}</span><h2>${esc(c.client)}</h2><p>${esc(c.title)}</p></div>
    </div>
    <div class="case-modal-grid">
      <div class="case-modal-main">
        <p class="case-summary">${esc(c.summary)}</p>
        <div class="case-compare" data-compare>
          <img class="case-compare__img case-compare__after" src="${c.img}" alt="${esc(c.alt)} — final grade" width="1200" height="750" />
          <img class="case-compare__img case-compare__before" src="${c.img}" alt="${esc(c.alt)} — raw before grade" width="1200" height="750" style="clip-path: inset(0 55% 0 0)" />
          <span class="case-compare__line" style="left:45%"></span>
          <span class="case-compare__label case-compare__label--before">${esc(c.before)}</span>
          <span class="case-compare__label case-compare__label--after">${esc(c.after)}</span>
          <input type="range" min="0" max="100" value="45" aria-label="Compare before and after" />
        </div>
        <h3>Deliverables</h3>
        <ul class="case-deliverables">${c.deliverables.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
      </div>
      <aside class="case-modal-side">
        <div class="case-results"><h3>Results</h3>${c.metrics.map((m) => `<span>${esc(m)}</span>`).join("")}</div>
        <a class="btn btn--primary btn--wide" href="${wa}" target="_blank" rel="noopener">Order Similar Project on WhatsApp</a>
        <button type="button" class="btn btn--tonal btn--wide" id="case-prefill">Pre-fill quote form</button>
        <p class="form-note">Replies in Hindi &amp; English · 9:30 am–6:10 pm IST</p>
      </aside>
    </div>`;
  modal.hidden = false; document.body.style.overflow = "hidden";
  const range = $(".case-compare input", body);
  const before = $(".case-compare__before", body); const line = $(".case-compare__line", body);
  range?.addEventListener("input", () => { const p = Number(range.value); before.style.clipPath = `inset(0 ${100 - p}% 0 0)`; line.style.left = `${p}%`; });
  $("#case-prefill", body)?.addEventListener("click", () => {
    closeCaseStudy();
    const select = $("#quote-form select[name='service']");
    if (select) { const match = [...select.options].find((o) => /logo|brand/i.test(o.textContent) && /brand|film/i.test(c.cat)) || [...select.options].find((o) => o.textContent.trim() === "Graphic Design"); if (match) select.value = match.value || match.textContent; }
    const brief = $("#quote-form textarea[name='brief']");
    if (brief) brief.value = `Case study reference: ${c.client} — ${c.title}. I want a similar ${c.cat.toLowerCase()} project.`;
    $("#contact")?.scrollIntoView({ behavior: "smooth" });
  });
  setTimeout(() => $("#case-modal-close")?.focus({ preventScroll: true }), 30);
}

function closeCaseStudy() {
  const modal = $("#case-modal"); if (modal) modal.hidden = true;
  document.body.style.overflow = "";
}

function renderShowreel() {
  const track = $("#showreel-track"); if (!track) return;
  track.innerHTML = SHOWREEL.map((item) => `<article class="showreel-panel" data-cat="${item.cat}">
    <img class="showreel-media" src="${item.img}" alt="${esc(item.alt)}" loading="lazy" width="640" height="400">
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
  renderServices(); renderCaseStudies(); renderShowreel(); renderFaqs(); observeReveals();
  const year = $("#year"); if (year) year.textContent = new Date().getFullYear();
}

window.CWShowreel = { filterShowreel, items: SHOWREEL };
window.CWServices = { services: SERVICES, faqs: FAQS };
window.CWCaseStudies = { items: CASE_STUDIES, open: openCaseStudy, close: closeCaseStudy };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initSiteContent, { once: true }); else initSiteContent();
