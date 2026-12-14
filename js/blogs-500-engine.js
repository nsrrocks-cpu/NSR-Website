/* ==========================================================================
   NR Visual Studio — 500-Article Content Hub Engine
   Deterministic, categorized article dataset (8 niches, 500 entries) with
   generated SVG/video-style previews, search, filters, pagination and a
   full reader modal. No external media dependencies.
   ========================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pad2 = (n) => String(n).padStart(2, "0");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Canonical origin for article metadata. The live custom domain is the
   canonical host; the .pages.dev deployment remains a preview. */
const SEO_ORIGIN = "https://natwarrathore.in";
const BLOG_SEO = {
  title: document.title,
  description: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
  canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || `${SEO_ORIGIN}/blog/`,
  robots: "index, follow, max-image-preview:large, max-snippet:-1",
  ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") || document.title,
  ogDescription: document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "",
  ogType: "website",
  ogUrl: `${SEO_ORIGIN}/blog/`,
  ogImage: `${SEO_ORIGIN}/media/og-cover.jpg`,
  twitterTitle: document.querySelector('meta[name="twitter:title"]')?.getAttribute("content") || document.title,
  twitterDescription: document.querySelector('meta[name="twitter:description"]')?.getAttribute("content") || "",
  twitterImage: `${SEO_ORIGIN}/media/og-cover.jpg`
};
function setHead(selector, attr, value) {
  const el = document.head.querySelector(selector);
  if (el && value != null) el.setAttribute(attr, value);
}
function upsertMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute("content", content);
}
function articleCanonical(article) {
  return `${SEO_ORIGIN}/blog/?article=${encodeURIComponent(article.id)}`;
}
function setArticleSeo(article) {
  const url = articleCanonical(article);
  document.title = `${article.title} | Natwar Rathore Creative World`;
  setHead('meta[name="description"]', "content", article.excerpt);
  setHead('meta[name="robots"]', "content", BLOG_SEO.robots);
  setHead('link[rel="canonical"]', "href", url);
  setHead('meta[property="og:title"]', "content", article.title);
  setHead('meta[property="og:description"]', "content", article.excerpt);
  setHead('meta[property="og:url"]', "content", url);
  setHead('meta[property="og:type"]', "content", "article");
  setHead('meta[property="og:image"]', "content", BLOG_SEO.ogImage);
  setHead('meta[name="twitter:title"]', "content", article.title);
  setHead('meta[name="twitter:description"]', "content", article.excerpt);
  setHead('meta[name="twitter:image"]', "content", BLOG_SEO.twitterImage);
  upsertMeta("property", "article:published_time", article.date);
  upsertMeta("property", "article:modified_time", article.date);
  upsertMeta("property", "article:section", article.categoryLabel);
  upsertMeta("property", "article:tag", article.tags.join(", "));
}
function resetArticleSeo() {
  document.title = BLOG_SEO.title;
  setHead('meta[name="description"]', "content", BLOG_SEO.description);
  setHead('meta[name="robots"]', "content", BLOG_SEO.robots);
  setHead('link[rel="canonical"]', "href", BLOG_SEO.canonical);
  setHead('meta[property="og:title"]', "content", BLOG_SEO.ogTitle);
  setHead('meta[property="og:description"]', "content", BLOG_SEO.ogDescription);
  setHead('meta[property="og:url"]', "content", BLOG_SEO.ogUrl);
  setHead('meta[property="og:type"]', "content", BLOG_SEO.ogType);
  setHead('meta[property="og:image"]', "content", BLOG_SEO.ogImage);
  setHead('meta[name="twitter:title"]', "content", BLOG_SEO.twitterTitle);
  setHead('meta[name="twitter:description"]', "content", BLOG_SEO.twitterDescription);
  setHead('meta[name="twitter:image"]', "content", BLOG_SEO.twitterImage);
  document.head.querySelectorAll('meta[property^="article:"]').forEach((el) => el.remove());
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); }
function seeded(seed) { let x = (hashStr(seed) || 1) >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
function fill(template, vars) { return String(template).replaceAll("{topic}", vars.topic).replaceAll("{audience}", vars.audience).replaceAll("{angle}", vars.angle).replaceAll("{outcome}", vars.outcome).replaceAll("{metric}", vars.metric); }

const BLOG_CATEGORIES = {
  reels: {
    label: "Instagram Reels & Short-Form Video", short: "Reels", count: 72, hue: "#1E78FF",
    topics: ["clinic reels", "restaurant reels", "property walkthrough reels", "coaching institute reels", "product demo reels", "before-after reels", "doctor explainers", "festival offer reels", "real-estate launch reels", "fitness transformation reels", "cafe menu reels", "e-commerce product reels"],
    angles: ["Hook-First Editing", "Caption-Led Retention", "B-Roll Rhythm", "Loopable Endings", "Trending Audio Workflow", "Pattern-Interrupt Cuts", "Save-Worthy Tutorials", "Comment-Starting Hooks"],
    audiences: ["doctors & clinics", "cafés & restaurants", "real-estate teams", "coaches & creators", "local shops", "e-commerce brands"],
    outcomes: ["more saves and shares", "faster enquiries", "higher watch time", "cleaner exports", "a repeatable weekly system", "better profile visits"],
    problems: ["Most reels lose viewers before the value lands.", "Raw footage often contains a good story buried under long pauses.", "Captions are added too late, or not at all, so mute viewers drop off."],
    steps: [
      "Open on the result or problem in the first 2 seconds — never with a logo animation. State the promise in one short line.",
      "Structure the reel as Hook → Proof → Payoff → CTA. Cut every 1–3 seconds with a new visual: face, hands, product, place or text emphasis.",
      "Burn captions in large, high-contrast type with one idea per screen. Keep key words inside the safe zone and highlight only the words that carry meaning.",
      "Use licensed music under dialogue, duck it by 12–18 dB beneath voice, and export clean audio peaks around −1 dBTP.",
      "End on a loopable visual or a question that invites a reply. Pin the best comment and reply within the first hour.",
      "Review saves, shares and average watch time after 24 hours; re-cut the weakest middle section before boosting anything."
    ],
    mistakes: ["Starting with an intro instead of the hook.", "One long talking-head shot with no B-roll.", "Tiny captions that disappear on small screens.", "Uploading a watermarked draft export.", "Judging performance by views alone."],
    checklist: ["Hook visible in first 2 seconds", "Captions readable on mute", "Faces/text in safe zone", "Royalty-free or licensed audio", "1080×1920 export, loudness checked", "One CTA in the final frame"],
    metrics: ["first-2-second retention", "average watch percentage", "saves per 1,000 views"],
    tools: ["hook-retention-pacing-timer", "teleprompter-with-auto-scroll-mirror", "9-16-vertical-safe-zone-guide-generator", "subtitle-timestamp-shifter-formatter", "voiceover-word-count-to-seconds", "chapter-timestamp-generator"]
  },
  youtube: {
    label: "YouTube Growth & Long-Form Video", short: "YouTube", count: 72, hue: "#6C3CE9",
    topics: ["doctor education videos", "faceless explainer channels", "real-estate walkthroughs", "coaching lessons", "product reviews", "clinic tours", "property evaluations", "podcast clips", "training tutorials", "brand stories", "event films", "search-led health videos"],
    angles: ["Retention Scripting", "Thumbnail Systems", "Chapter-Led Discovery", "B-Roll Storytelling", "Search Intent Mapping", "Cold-Viewer Hooks", "Series Architecture", "Analytics-Led Sequels"],
    audiences: ["doctors & hospitals", "educators & coaches", "real-estate creators", "faceless channels", "local brands", "consultants"],
    outcomes: ["higher CTR", "longer sessions", "more subscribe actions", "better search visibility", "trusted authority", "a calmer upload rhythm"],
    problems: ["Viewers decide in seconds, but most intros take minutes.", "A strong video still fails if the thumbnail promise is unclear.", "Long recordings become publishable only with a retention structure."],
    steps: [
      "Write the title and thumbnail promise first. Promise one clear payoff viewers can verify inside the video.",
      "Open with the question or result, then a 5-second roadmap. Remove channel intros and sponsor reads from the cold open.",
      "Script in chapters: problem, method, proof, objection, payoff. Record B-roll for every abstract claim.",
      "Cut dead air aggressively, vary shot scale every 20–45 seconds, and keep captions on for technical terms.",
      "Add chapters, end screens and pinned resources. Link the next video where the current promise naturally continues.",
      "After publishing, compare CTR, first-30-second retention and returning viewers; fix the weakest chapter first."
    ],
    mistakes: ["Clickbait the video cannot deliver.", "One take with no visual changes.", "Titles written for insiders instead of searchers.", "No captions for medical or technical terms.", "Ignoring retention graphs after upload."],
    checklist: ["Title promise matches payoff", "Thumbnail readable at 10% size", "Hook + roadmap in 10 seconds", "Chapters added", "Captions proofread", "End screen + next-video link"],
    metrics: ["CTR", "average view duration", "returning viewers"],
    tools: ["youtube-title-tag-optimizer", "youtube-reels-thumbnail-previewer", "video-bitrate-file-size-estimator", "b-roll-shot-list-storyboard-builder", "timecode-calculator", "frame-to-second-converter"]
  },
  branding: {
    label: "Logo Design & Brand Identity Systems", short: "Branding", count: 62, hue: "#7C2AE8",
    topics: ["clinic logos", "café identities", "real-estate brands", "coaching institutes", "e-commerce labels", "hospital marks", "restaurant packaging", "creator wordmarks", "pharma packaging", "gym logos", "jewellery identities", "consulting brands"],
    angles: ["Strategy-First Identity", "Vector-First Craft", "Color Psychology", "Typography Systems", "Signboard-Ready Marks", "Packaging Consistency", "WhatsApp Profile Lockups", "Brand Guardian Files"],
    audiences: ["clinics & hospitals", "cafés & restaurants", "local retailers", "real-estate firms", "coaches", "startups"],
    outcomes: ["instant recognition", "print-ready files", "consistent socials", "premium shelf presence", "faster recall", "fewer redesign requests"],
    problems: ["A downloaded icon cannot survive a signboard, invoice and reel cover.", "Random fonts and gradients break trust across touchpoints.", "Without source files, every future design starts from zero."],
    steps: [
      "Start with audience, promise and three competitor references. Decide what the mark must say at 16px and at 16 feet.",
      "Sketch directions in pencil before software: symbol, monogram, wordmark and badge. Reduce each to one idea.",
      "Refine the winner as pure vector geometry. Test black, white, one-color and reversed versions before color.",
      "Build a compact palette (primary, support, neutral) with HEX/RGB/CMYK values and contrast-checked pairings.",
      "Pair one display font with one text font. Set headline/body sizes for social, print and signage.",
      "Deliver AI/SVG/PNG masters plus a one-page usage sheet: clear space, minimum size, do/don't examples."
    ],
    mistakes: ["Using a stock logo everyone has seen.", "Gradients that cannot print embroidered or stamped.", "Delivering only a JPG.", "Too many colors with no hierarchy.", "No one-color version for bills and stamps."],
    checklist: ["Works at favicon size", "One-color version included", "AI/SVG/PNG delivered", "Palette with CMYK values", "Font licenses noted", "Usage sheet included"],
    metrics: ["recognition in a 5-second test", "reprint consistency", "design revision requests"],
    tools: ["contrast-checker", "css-gradient-mesh-generator", "brand-palette-extractor", "svg-blob-wave-generator", "font-pairing-preview", "mockup-frame-preview"]
  },
  ai: {
    label: "AI Video, Avatars & Creative Automation", short: "AI Video", count: 72, hue: "#D41EE8",
    topics: ["doctor avatar explainers", "AI product shoots", "AI ad videos", "multilingual spokesperson clips", "faceless health videos", "AI B-roll for clinics", "AI voiceover reels", "AI festival posters", "AI product demos", "AI training videos", "AI testimonial-style ads", "AI packshots"],
    angles: ["Responsible Avatar Workflow", "Hybrid Human + AI Editing", "Prompt-to-Post Pipeline", "AI Voice Direction", "AI B-Roll Systems", "Batch Content Production", "Disclosure-First Publishing", "Human Review Loops"],
    audiences: ["hospitals & clinics", "local brands", "creators", "coaches", "e-commerce sellers", "agencies"],
    outcomes: ["faster turnaround", "lower reshoot cost", "consistent posting", "multilingual reach", "safer claims", "more usable B-roll"],
    problems: ["AI output is fastest when a human owns script, standards and final review.", "Avatars without disclosure erode trust, especially in health content.", "Generic prompts produce generic visuals that nobody remembers."],
    steps: [
      "Write the script first — hook, three beats, disclaimer where needed, CTA. AI should visualize a finished script, not invent one.",
      "Generate in batches: avatar takes, B-roll plates and product shots. Keep one visual style prompt as the project bible.",
      "Direct voice like an actor: pace, pauses and emphasis marks. Listen at 0.8× for robotic edges before editing.",
      "Edit human-first: real footage where trust matters, AI for inserts, diagrams and scale. Add captions and sources.",
      "Disclose AI/synthetic elements clearly where platforms or ethics require it. Never fabricate patient outcomes or testimonials.",
      "Archive prompts, seeds and outputs with the project so future videos stay visually consistent."
    ],
    mistakes: ["Publishing raw AI output without review.", "Fake before/after medical imagery.", "Inconsistent avatar styling between videos.", "No captions for AI voiceovers.", "Using unlicensed voices or faces."],
    checklist: ["Script approved before generation", "Disclosure added where required", "Human fact-check completed", "Captions + disclaimer present", "Prompts archived", "Rights/licenses recorded"],
    metrics: ["production hours saved", "cost per finished minute", "correction requests"],
    tools: ["ai-video-scene-prompt-builder", "ai-image-prompt-enhancer-negative-builder", "brand-voice-system-prompt-generator", "voiceover-word-count-to-seconds", "subtitle-timestamp-shifter-formatter", "teleprompter-with-auto-scroll-mirror"]
  },
  local: {
    label: "Local Business Marketing — Hisar, Haryana & Tier-2 India", short: "Local Marketing", count: 72, hue: "#1E78FF",
    topics: ["clinic marketing in Hisar", "café launch campaigns", "property lead reels", "school admissions content", "restaurant offers", "gym membership drives", "jewellery festival campaigns", "diagnostic centre awareness", "coaching enrolment reels", "salon launch content", "pharmacy trust content", "hotel weekend offers"],
    angles: ["Offer-Led Reels", "Google Discovery Content", "WhatsApp-First Funnels", "Festival Campaign Systems", "Review-to-Reel Repurposing", "Walk-In Friendly Content", "Retargeting Creative Sets", "Hyperlocal Storytelling"],
    audiences: ["clinics in Hisar", "cafés & restaurants", "real-estate dealers", "schools & coaching", "local retailers", "salons & gyms"],
    outcomes: ["more calls and walk-ins", "clearer offers", "better Google visibility", "repeat weekly content", "trust before purchase", "measurable enquiries"],
    problems: ["Local buyers decide fast and trust people they can recognize.", "Generic brand posts rarely mention the offer, place or next step.", "Websites without updated posts look closed even when they are open."],
    steps: [
      "Name one audience, one offer and one action. “Book a consultation this week” beats “high-quality service since 2010.”",
      "Film where customers already are: entrance, counter, treatment room, table, site office. Real places build local trust.",
      "Publish the same core message as a reel, a Google post and a WhatsApp status. Consistency creates recognition.",
      "Show proof ethically: team, process, before-care routines and frequently asked questions — never invented results.",
      "Use Hindi/Hinglish captions where your customers actually speak. Local language is a targeting feature, not a compromise.",
      "Track calls, directions and WhatsApp taps weekly. Repeat the creative that produced enquiries, not just likes."
    ],
    mistakes: ["Posting offers without date, place or CTA.", "Stock photos that locals cannot recognize.", "No Google Business Profile updates.", "English-only copy for a Hindi-first market.", "Boosting a weak creative because it is cheap."],
    checklist: ["Offer + date + place clear", "Real location filmed", "WhatsApp/call tap tested", "Google post published", "Captions in customer language", "Enquiries tracked"],
    metrics: ["calls + directions", "WhatsApp taps", "walk-ins from content"],
    tools: ["whatsapp-click-to-chat-link-generator", "instagram-bio-line-break-formatter", "local-seo-google-business-post-formatter", "content-calendar-sprint-generator", "hinglish-hook-cta-headline-generator", "hashtag-mixer-safe-set-organizer"]
  },
  design: {
    label: "Graphic Design, Print & Social Media Creatives", short: "Design", count: 62, hue: "#6C3CE9",
    topics: ["festival posters", "menu design", "brochures", "business cards", "packaging labels", "ad creatives", "carousels", "event flex banners", "invoice identities", "social grids", "offer posters", "catalogue layouts"],
    angles: ["Hierarchy-First Layout", "Print-Ready Files", "Grid Systems", "Offer Poster Psychology", "Carousel Storytelling", "Brand-Consistent Socials", "Type-Led Design", "Color-Safe Printing"],
    audiences: ["cafés & restaurants", "retailers", "clinics", "real-estate brands", "coaching institutes", "e-commerce sellers"],
    outcomes: ["sharper print output", "faster approvals", "consistent feeds", "clearer offers", "premium perceived value", "fewer reprints"],
    problems: ["Beautiful files fail when margins, bleed or fonts are wrong.", "Social posts lose impact when every element shouts at once.", "Print and screen need different color thinking."],
    steps: [
      "Decide the one message and action first. Everything else — image, type, color — supports that hierarchy.",
      "Set the grid before decorating: margins, columns and baseline. Strong layout makes even simple art look premium.",
      "For print, work in CMYK with 3mm bleed, 300 DPI and outlined fonts. Keep vital text inside the safe margin.",
      "For socials, design at final pixel size, keep text large, and leave platform UI zones empty.",
      "Limit the palette and typefaces. Consistency across six posts teaches the audience to recognize you instantly.",
      "Proof on a real phone and a printed sample when possible. Screens lie; paper and feeds do not."
    ],
    mistakes: ["Delivering RGB files for offset printing.", "Text touching the trim edge.", "Low-resolution logos stretched to banner size.", "Five fonts and eight colors in one poster.", "No print-ready PDF with bleed."],
    checklist: ["CMYK + bleed for print", "300 DPI images", "Fonts outlined/embedded", "Hierarchy reads in 3 seconds", "Safe zones respected", "Proof checked at final size"],
    metrics: ["approval rounds", "reprint errors", "offer response rate"],
    tools: ["aspect-ratio-social-safe-zone-calculator", "image-compressor-format-converter", "duotone-photo-filter", "mockup-frame-preview", "glassmorphism-css-generator", "box-shadow-layer-builder"]
  },
  seo: {
    label: "Technical SEO, Website Speed & Digital Growth", short: "SEO", count: 48, hue: "#7C2AE8",
    topics: ["service-page SEO", "clinic websites", "video pages", "blog hubs", "local landing pages", "image optimization", "schema markup", "Core Web Vitals", "sitemap hygiene", "internal linking", "content clusters", "lead tracking"],
    angles: ["Search-Intent Mapping", "Schema-First Visibility", "Speed Budgeting", "Content Cluster Systems", "Canonical Hygiene", "Conversion Tracking", "Faceted URL Control", "Technical Audit Sprints"],
    audiences: ["clinics & hospitals", "local service businesses", "creators", "e-commerce stores", "agencies", "portfolio sites"],
    outcomes: ["clean indexing", "faster pages", "richer results", "trackable leads", " fewer duplicate pages", "durable rankings"],
    problems: ["Search engines reward clarity: one page, one intent, correct schema.", "Heavy hero video and uncompressed images quietly kill conversions.", "Duplicate URLs split authority and confuse reporting."],
    steps: [
      "Map one primary intent per URL. Title, H1, hero copy and schema must all describe the same promise.",
      "Fix crawl basics first: canonical tags, robots rules, XML sitemap, status codes and internal links to important pages.",
      "Add valid JSON-LD: ProfessionalService/LocalBusiness, FAQPage, BlogPosting and VideoObject where applicable.",
      "Budget performance: compress media, lazy-load below-fold assets, preload only the hero font/video poster.",
      "Instrument conversion events: WhatsApp clicks, calls, form starts and submissions. Ranking without measurement is guessing.",
      "Ship in sprints: audit, fix the highest-impact cluster, submit sitemap, then measure impressions and actions."
    ],
    mistakes: ["Multiple H1s and competing intents per page.", "Schema that contradicts visible content.", "Autoplaying hero video on mobile data.", "Thin doorway pages for every keyword.", "No canonical on filtered/search pages."],
    checklist: ["Canonical self-referencing", "Valid JSON-LD", "Sitemap submitted", "Hero media compressed", "Events tracked", "Internal links intentional"],
    metrics: ["indexed pages", "impressions → clicks", "conversion events"],
    tools: ["meta-title-description-serp-preview", "open-graph-twitter-card-generator", "schema-org-json-ld-generator", "keyword-density-readability-analyzer", "robots-txt-sitemap-xml-generator", "canonical-redirect-rule-generator"]
  },
  freelance: {
    label: "Freelancing, Client Briefs & Creative Pricing", short: "Freelancing", count: 40, hue: "#D41EE8",
    topics: ["video editing pricing", "logo project quotes", "monthly reel retainers", "client onboarding", "revision systems", "international clients", "remote delivery workflows", "rate cards", "scope documents", "payment milestones", "case-study writing", "proofing and approvals"],
    angles: ["Value-Based Quoting", "Scope-First Agreements", "Retainer Design", "Revision Boundary Systems", "Async Client Collaboration", "Proofing Workflows", "Milestone Cashflow", "Portfolio Proof"],
    audiences: ["freelance editors", "design studios", "solo creators", "small agencies", "remote specialists"],
    outcomes: ["clearer quotes", "fewer unpaid revisions", "predictable cashflow", "calmer delivery days", "stronger referrals", "professional handoffs"],
    problems: ["Most pricing stress comes from vague scope, not from the market.", "Unlimited revisions quietly convert fixed quotes into losses.", "International work needs timezone systems, not late-night heroics."],
    steps: [
      "Quote from deliverables, rounds and timeline — never from “one small video.” Put numbers in writing before work starts.",
      "Use a short brief: goal, audience, assets, examples, deadline, decision-maker. Missing answers become delays later.",
      "Include revision rounds and what counts as a new direction. Consolidate feedback into one list per round.",
      "Share files by link with naming discipline: Client_Campaign_Ratio_Date_Version. Everyone finds the current cut instantly.",
      "Collect an advance or milestone payment for larger work. Clear payment terms protect both sides.",
      "Close every project with a manifest, sources/licenses note and one measurable result for your portfolio."
    ],
    mistakes: ["Starting before scope and price are agreed.", "Accepting feedback across five chats and calls.", "No advance on large projects.", "Sending finals without a file manifest.", "Discounting before defining deliverables."],
    checklist: ["Written quote approved", "Advance/milestone agreed", "Revision rounds defined", "File naming followed", "Delivery manifest sent", "Testimonial requested"],
    metrics: ["quote-to-close rate", "hours per project", "late delivery count"],
    tools: ["freelance-project-quote-retainer-estimator", "gst-invoice-tax-split-calculator", "video-editing-rate-card-builder", "creative-brief-generator", "contract-scope-payment-milestone-planner", "delivery-package-manifest-builder", "client-onboarding-questionnaire-builder"]
  },
  videoediting: {
    label: "Video Editing Mastery — Premiere, DaVinci, CapCut & Shorts", short: "Video Editing", count: 500, hue: "#FF5A3D",
    topics: [
      "Premiere Pro editing workflow","DaVinci Resolve color grading","CapCut Reels editing","YouTube video editing","short-form video editing","podcast video editing","wedding video editing","travel vlog editing","gaming montage editing","real estate video editing","product video editing","talking head editing","documentary editing","music video editing","Instagram Reels editing","YouTube Shorts editing","TikTok video editing","corporate video editing","course video editing","faceless YouTube editing",
      "video transitions","J-cuts and L-cuts","color correction basics","color grading LUTs","audio cleanup for video","background music mixing","subtitle and caption editing","green screen editing","speed ramping","slow motion editing","multicam editing","vertical video repurposing","thumbnail-friendly video hooks","storytelling in edits","B-roll editing","jump cut editing","text animation for videos","motion graphics for editors","video export settings","4K video editing",
      "mobile video editing","laptop video editing setup","video editing for beginners","freelance video editing","video editing portfolio","client video revisions","wedding highlight reels","event aftermovie editing","fitness video editing","food video editing","fashion reel editing","beauty video editing","educational video editing","news style editing","testimonial video editing","ad creative editing","UGC video editing","before after edit breakdowns","cinematic video editing","viral video editing"
    ],
    angles: ["Beginner-to-Pro Workflow","Retention-First Editing","Color & Mood Craft","Audio-First Polish","Speed & Shortcut System","Client-Ready Delivery","Mobile-to-Desktop Pipeline","Story Structure","Hook & Pacing","Export & Quality Control","Trend-Aware Editing","Portfolio-Building Practice"],
    audiences: ["beginner editors","YouTube creators","Reels creators","freelance video editors","wedding filmmakers","coaches and educators","small businesses","social media managers","podcasters","D2C brands"],
    outcomes: ["faster edits","cleaner audio","higher retention","better color consistency","professional exports","more client approvals","stronger portfolios","more views and watch time"],
    problems: ["Most edits feel slow because the workflow has no structure.","Great footage gets ignored when the hook and pacing are weak.","Bad audio and messy exports make good videos look amateur."],
    steps: [
      "Define the viewer and the one outcome before opening the timeline. Label footage, sync audio, and build a rough cut that tells the story without effects.",
      "Tighten pacing: remove pauses, use J/L cuts for natural flow, and place pattern interrupts every few seconds for short-form or every 20–45 seconds for long-form.",
      "Fix audio first (noise, levels, music ducking), then color correct for consistency and color grade for mood. Captions and on-screen text come after the story is locked.",
      "Add motion, transitions and graphics only where they clarify meaning. Keep branding, fonts and safe zones consistent across the whole video.",
      "Export with the right codec, bitrate and aspect ratio for the platform. Watch the final file on a phone before publishing or sending to a client.",
      "Review retention and feedback, then save presets/templates for hooks, captions, color and exports so the next edit is faster."
    ],
    mistakes: ["Adding effects before the story works.","Ignoring audio quality.","Overusing transitions and presets.","Exporting with wrong aspect ratio or bitrate.","Editing without a clear hook or CTA."],
    checklist: ["Story locked before effects","Audio leveled and clean","Color consistent across shots","Captions readable and safe-zone checked","Correct aspect ratio/export settings","Final watched on phone"],
    metrics: ["average watch time","audience retention","export error rate","edit turnaround time"],
    tools: ["timecode-calculator","frame-to-second-converter","video-bitrate-file-size-estimator","subtitle-timestamp-shifter-formatter","voiceover-word-count-to-seconds","chapter-timestamp-generator","youtube-reels-thumbnail-previewer","b-roll-shot-list-storyboard-builder"]
  },
  hiring: {
    label: "Hiring Creative Pros — Video Editors, Designers & Services", short: "Hiring", count: 100, hue: "#00A67D",
    topics: [
      "freelance video editor","YouTube video editing services","Instagram Reels editor","graphic designer for businesses","logo designer","video editing service",
      "hire a video editor","YouTube editor for creators","Reels editor for brands","short-form video editor","podcast video editor","wedding video editor",
      "ecommerce video editing service","real estate video editing service","ads video editing service","UGC video editing service","corporate video editing service",
      "brand identity designer","social media graphic designer","packaging designer for small business","ad creative designer","thumbnail designer for YouTube",
      "local graphic designer near me","remote graphic designer","affordable logo designer for startups","business logo redesign","custom logo design service",
      "video editing agency vs freelancer","monthly video editing retainer","video editor for coaches","video editor for clinics","video editor for D2C brands"
    ],
    angles: ["Buyer’s Guide","Pricing & Packages","Hiring Checklist","Portfolio Evaluation","Scope & Briefing","ROI-Focused Selection","Red Flags to Avoid","Agency vs Freelancer","Turnaround & Workflow","Quality Benchmarks"],
    audiences: ["small businesses","startups","YouTube creators","D2C brands","clinics and doctors","real estate teams","coaches and consultants","marketing managers","founders","ecommerce sellers"],
    outcomes: ["better hires","faster turnaround","fewer revisions","clearer pricing","higher conversion creatives","consistent brand quality","measurable ROI","less production stress"],
    problems: ["Most buyers search for 'video editor' but mix tool intent with hiring intent, which makes choosing a service confusing.","Cheap editing often costs more after missed deadlines, weak hooks and endless revisions.","Without a clear brief, even a good editor or designer delivers the wrong outcome."],
    steps: [
      "Define the job before you hire: platform, format, volume, style references, deadline and the business outcome (leads, sales, watch time, trust).",
      "Review proof, not promises: ask for niche-relevant samples, raw-to-final examples, and how they handle hooks, captions, color and sound.",
      "Set scope in writing: deliverables, aspect ratios, revision rounds, turnaround, source files, and who owns the final assets.",
      "Start with a paid test project (one reel/video or one design) to validate communication, quality and speed before a retainer.",
      "Use a simple feedback loop: one consolidated comment list, clear timestamps, and approval milestones to avoid revision chaos.",
      "Track results after delivery (CTR, retention, leads, CPA, brand consistency) and keep the specialist who moves the metric that matters."
    ],
    mistakes: ["Hiring on price alone.","No test project before a monthly retainer.","Vague briefs like 'make it viral'.","No revision or usage-rights terms.","Judging only views instead of business outcomes."],
    checklist: ["Clear brief and references","Niche-relevant portfolio checked","Test project completed","Scope, timeline and revisions written","File formats and ownership confirmed","Success metric agreed"],
    metrics: ["cost per deliverable","turnaround time","revision count","CTR/retention or lead rate"],
    tools: ["freelance-project-quote-retainer-estimator","creative-brief-generator","contract-scope-payment-milestone-planner","client-onboarding-questionnaire-builder","video-editing-rate-card-builder","delivery-package-manifest-builder"]
  }
};

const TITLE_FORMATS = [
  (a) => `${a.angle} for ${a.audience}: Master ${a.topic}`,
  (a) => `${capitalize(a.topic)} — The ${a.formatLabel} for ${a.audience}`,
  (a) => `How ${a.audience} Can Use ${a.angle} to Improve ${capitalize(a.topic)}`,
  (a) => `${a.angle}: A Practical Guide to ${capitalize(a.topic)} for ${a.audience}`,
  (a) => `Avoid These ${capitalize(a.topic)} Mistakes: ${a.angle} for ${a.audience}`,
  (a) => `${capitalize(a.topic)} Metrics: ${a.angle} for ${a.audience}`,
  (a) => `The ${a.audience} ${a.angle} System for ${capitalize(a.topic)}`,
  (a) => `${capitalize(a.topic)} — ${a.outcome} with ${a.angle}`
];
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

function buildArticles() {
  const articles = []; const seenTitles = new Set(); const seenIds = new Set();
  let globalIndex = 0;
  const baseDate = new Date("2026-12-07T00:00:00");
  Object.entries(BLOG_CATEGORIES).forEach(([catId, cat]) => {
    for (let n = 0; n < cat.count; n++) {
      let salt = 0, title = "", vars = null, id = "";
      while (true) {
        const topic = cat.topics[(n + salt) % cat.topics.length];
        const angle = cat.angles[Math.floor(n / cat.topics.length + salt) % cat.angles.length];
        const audience = cat.audiences[(n * 5 + salt * 2 + n) % cat.audiences.length];
        const outcome = cat.outcomes[(Math.floor(n / 3) + salt * 3 + n) % cat.outcomes.length];
        const metric = cat.metrics[(n + salt) % cat.metrics.length];
        const problem = cat.problems[(n + salt) % cat.problems.length];
        const formatIndex = (n + salt) % TITLE_FORMATS.length;
        const formatLabel = ["Playbook", "Checklist", "Workflow", "Guide", "Mistake Audit", "Metrics Review", "System", "Outcome Plan"][formatIndex];
        vars = { topic, angle, audience, outcome, metric, problem, formatLabel };
        title = TITLE_FORMATS[formatIndex](vars);
        id = slugify(`${catId}-${title}`);
        if (!seenTitles.has(title) && !seenIds.has(id)) break;
        salt++;
        if (salt > 80) { title = `${title} — ${audience}`; id = slugify(`${catId}-${title}-${n}`); break; }
      }
      seenTitles.add(title); seenIds.add(id);
      const steps = [0, 1, 2, 3, 4, 5].map((i) => fill(cat.steps[(n + i) % cat.steps.length], vars));
      const mistakes = [0, 1, 2].map((i) => fill(cat.mistakes[(n + i) % cat.mistakes.length], vars));
      const checklist = [0, 1, 2, 3, 4, 5].map((i) => `${cat.checklist[(n + i) % cat.checklist.length]} — ${vars.topic}`);
      const excerpt = `${capitalize(vars.topic)} for ${vars.audience}: a ${vars.formatLabel.toLowerCase()} on ${vars.angle.toLowerCase()}, with ${vars.metric} benchmarks and a copy-ready checklist built for ${vars.outcome}.`;
      const date = new Date(baseDate); date.setDate(date.getDate() - Math.floor(globalIndex / 2));
      const toolIds = [cat.tools[n % cat.tools.length], cat.tools[(n + 2) % cat.tools.length], cat.tools[(n + 4) % cat.tools.length]];
      articles.push({
        id,
        title,
        excerpt,
        category: catId,
        categoryLabel: cat.label,
        short: cat.short,
        tags: [cat.short, vars.audience.split(" ")[0], vars.angle.split(" ")[0], vars.formatLabel],
        audience: vars.audience,
        angle: vars.angle,
        topic: vars.topic,
        outcome: vars.outcome,
        metric: vars.metric,
        format: vars.formatLabel,
        date: date.toISOString().slice(0, 10),
        readMins: 4 + (globalIndex % 4),
        tools: toolIds,
        takeaways: checklist.slice(0, 4),
        sections: [
          { heading: `Why ${vars.topic} matters now`, body: `${vars.problem} For ${vars.audience}, the goal is simple: ${vars.outcome}. The work below is organized around ${vars.angle.toLowerCase()} so it can be applied this week, not someday.` },
          { heading: `The ${vars.angle} playbook`, body: `${steps[0]} ${steps[1]} ${steps[2]}` },
          { heading: "Mistakes that stall progress", body: `${fill(mistakes[0], vars)} ${fill(mistakes[1], vars)} ${fill(mistakes[2], vars)}` },
          { heading: `Measure ${vars.metric}, then improve`, body: `${steps[3]} ${steps[4]} Review ${vars.metric} after the first cycle, then ${steps[5]}` }
        ],
        checklist
      });
      globalIndex++;
    }
  });
  return articles;
}

const NCW_BLOG_ARTICLES = buildArticles();
window.NCW_BLOG_ARTICLES = NCW_BLOG_ARTICLES;

/* ---------- Editorial photography pools (53 verified Unsplash assets) ---------- */
/* Photography pools, one curated set per category.
   Two rules govern these lists:
   1. Every frame has to be plausible for the category — a "restaurant reels"
      guide used to open on a mountain landscape because the old code picked by
      global article index, which ignored the category pool entirely.
   2. `reels` is exactly 12 long and ordered to match `BLOG_CATEGORIES.reels.topics`
      (see buildArticles: topic = topics[(n + salt) % len], salt 0 on the first
      pass), so article n of the reels category always lands on the photo that
      matches its topic. scripts/audit.mjs also requires >=10 distinct photos
      across the first 12 reels covers. */
const BLOG_PHOTOS = {
  reels: ["photo-1631217868264-e5b90bb7e133", "photo-1414235077428-338989a2e8c0", "photo-1564013799919-ab600027ffc6", "photo-1509062522246-3755977927d7", "photo-1542291026-7eec264c27ff", "photo-1522337360788-8b13dee7a37e", "photo-1576091160399-112ba8d25d1d", "photo-1492684223066-81342ee5ff30", "photo-1600585154340-be6161a56a0c", "photo-1571019613454-1cb2f99b2d8b", "photo-1555396273-367ea4eb4db5", "photo-1441986300917-64674bd600d8"],
  youtube: ["photo-1598488035139-bdbb2231ce04", "photo-1611162616475-46b635cb6868", "photo-1552664730-d307ca884978", "photo-1521737604893-d14cc237f11d", "photo-1497366811353-6870744d04b2", "photo-1556761175-b413da4baf72", "photo-1522071820081-009f0129c71c", "photo-1533750349088-cd871a92f312", "photo-1460925895917-afdab827c52f", "photo-1551288049-bebda4e38f71", "photo-1499750310107-5fef28a66643", "photo-1509062522246-3755977927d7"],
  branding: ["photo-1561070791-2526d30994b5", "photo-1626785774573-4b799315345d", "photo-1558655146-9f40138edfeb", "photo-1522542550221-31fd19575a2d", "photo-1541462608143-67571c6738dd", "photo-1533750349088-cd871a92f312", "photo-1620641788421-7a1c342ea42e", "photo-1618005182384-a83a8bd57fbe", "photo-1634017839464-5c339ebe3cb4", "photo-1531297484001-80022131f5a1", "photo-1499750310107-5fef28a66643", "photo-1486312338219-ce68d2c6f44d"],
  ai: ["photo-1620641788421-7a1c342ea42e", "photo-1618005182384-a83a8bd57fbe", "photo-1634017839464-5c339ebe3cb4", "photo-1550745165-9bc0b252726f", "photo-1551288049-bebda4e38f71", "photo-1504868584819-f8e8b4b6d7e3", "photo-1460925895917-afdab827c52f", "photo-1486312338219-ce68d2c6f44d", "photo-1531297484001-80022131f5a1", "photo-1558655146-9f40138edfeb", "photo-1611162617213-7d7a39e9b1d7", "photo-1611162616305-c69b3fa7fbe0"],
  local: ["photo-1555396273-367ea4eb4db5", "photo-1414235077428-338989a2e8c0", "photo-1517248135467-4c7edcad34c4", "photo-1441986300917-64674bd600d8", "photo-1504674900247-0877df9cc836", "photo-1555244162-803834f70033", "photo-1560518883-ce09059eeffa", "photo-1564013799919-ab600027ffc6", "photo-1600585154340-be6161a56a0c", "photo-1524758631624-e2822e304c36", "photo-1497366811353-6870744d04b2", "photo-1556761175-b413da4baf72"],
  design: ["photo-1522542550221-31fd19575a2d", "photo-1561070791-2526d30994b5", "photo-1541462608143-67571c6738dd", "photo-1533750349088-cd871a92f312", "photo-1558655146-9f40138edfeb", "photo-1499750310107-5fef28a66643", "photo-1486312338219-ce68d2c6f44d", "photo-1556761175-b413da4baf72", "photo-1522071820081-009f0129c71c", "photo-1460925895917-afdab827c52f", "photo-1618005182384-a83a8bd57fbe", "photo-1620641788421-7a1c342ea42e"],
  seo: ["photo-1460925895917-afdab827c52f", "photo-1551288049-bebda4e38f71", "photo-1504868584819-f8e8b4b6d7e3", "photo-1533750349088-cd871a92f312", "photo-1499750310107-5fef28a66643", "photo-1486312338219-ce68d2c6f44d", "photo-1552664730-d307ca884978", "photo-1521737604893-d14cc237f11d", "photo-1497366811353-6870744d04b2", "photo-1556761175-b413da4baf72", "photo-1522071820081-009f0129c71c", "photo-1531297484001-80022131f5a1"],
  freelance: ["photo-1556761175-b413da4baf72", "photo-1522071820081-009f0129c71c", "photo-1499750310107-5fef28a66643", "photo-1486312338219-ce68d2c6f44d", "photo-1521737604893-d14cc237f11d", "photo-1552664730-d307ca884978", "photo-1541462608143-67571c6738dd", "photo-1533750349088-cd871a92f312", "photo-1509062522246-3755977927d7", "photo-1460925895917-afdab827c52f", "photo-1497366811353-6870744d04b2", "photo-1561070791-2526d30994b5"],
  /* editing bays, cameras, mics, timelines — the craft of the cut */
  videoediting: ["photo-1598488035139-bdbb2231ce04", "photo-1574717024653-61fd2cf4d44d", "photo-1492691527719-9d1e07e534b4", "photo-1516280440614-37939bbacd81", "photo-1611162617213-7d7a39e9b1d7", "photo-1611162616305-c69b3fa7fbe0", "photo-1611162616475-46b635cb6868", "photo-1492684223066-81342ee5ff30", "photo-1550745165-9bc0b252726f", "photo-1542291026-7eec264c27ff", "photo-1509062522246-3755977927d7", "photo-1524504388940-b1c1722653e1"],
  /* people, desks, interviews — hiring is a human frame, never a landscape */
  hiring: ["photo-1521737604893-d14cc237f11d", "photo-1522071820081-009f0129c71c", "photo-1556761175-b413da4baf72", "photo-1552664730-d307ca884978", "photo-1497366811353-6870744d04b2", "photo-1497366216548-37526070297c", "photo-1524758631624-e2822e304c36", "photo-1531297484001-80022131f5a1", "photo-1504868584819-f8e8b4b6d7e3", "photo-1551288049-bebda4e38f71", "photo-1460925895917-afdab827c52f", "photo-1486312338219-ce68d2c6f44d"]
};
const BLOG_FORMATS = { reels: "REEL", youtube: "VIDEO", branding: "BRAND", ai: "AI FILM", local: "LOCAL", design: "DESIGN", seo: "SEO", freelance: "GUIDE" };

/* Position of each article inside its own category (0, 1, 2 …). The old code
   used the global article index, so a category's pool was only ever hit by the
   first few articles and everything after them fell through to whatever the
   global position happened to line up with. */
const BLOG_CAT_POSITION = new Map();
(function indexByCategory() {
  const counter = Object.create(null);
  NCW_BLOG_ARTICLES.forEach((a) => {
    counter[a.category] = counter[a.category] || 0;
    if (!BLOG_CAT_POSITION.has(a.category)) BLOG_CAT_POSITION.set(a.category, new Map());
    BLOG_CAT_POSITION.get(a.category).set(a.id, counter[a.category]++);
  });
})();

function blogPhoto(article, w = 900, offset = 0) {
  const pool = BLOG_PHOTOS[article.category] || BLOG_PHOTOS.design;
  const position = (BLOG_CAT_POSITION.get(article.category) || new Map()).get(article.id) || 0;
  const id = pool[(position + offset * 3) % pool.length];
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=78`;
}
/* 3-5 contextual images for every article (distinct pool offsets). */
function articleGallery(article) {
  const captions = [
    `Planning ${article.topic} for ${article.audience}`,
    `Editing timeline: hooks, pacing and cut rhythm`,
    `Colour, captions and sound polish`,
    `Final export and publishing checklist`
  ];
  return `<div class="ncw-gallery"><h3>Related visuals</h3><div class="ncw-gallery-grid">${captions.map((cap, i) => `<figure class="ncw-gallery-item"><img src="${blogPhoto(article, 900, i + 1)}" alt="${esc(article.topic)} — ${esc(cap)}" loading="eager" decoding="async" width="900" height="520" data-blog-fallback="1" /><figcaption>${esc(cap)}</figcaption></figure>`).join("")}</div></div>`;
}
function articleCover(article, large = false, wide = false) {
  const cat = BLOG_CATEGORIES[article.category] || BLOG_CATEGORIES.reels;
  const fmt = BLOG_FORMATS[article.category] || "GUIDE";
  const playable = article.category === "reels" || article.category === "youtube" || article.category === "ai";
  /* the feature card spans two columns, so it needs a wider source than the
     standard card — otherwise a 900px asset is upscaled to ~1140px and softens */
  const w = large ? 1600 : wide ? 1400 : 900;
  const h = Math.round(w * 9 / 16);
  const eager = large || wide;
  return `<div class="article-cover${large ? " article-cover--lg" : ""}${wide ? " article-cover--wide" : ""}" style="--pill:${cat.hue}">
    <img src="${blogPhoto(article, w)}" alt="${esc(article.topic)} for ${esc(article.audience)}" loading="${eager ? "eager" : "lazy"}" width="${w}" height="${h}" data-fallback-label="${esc(article.short)}" />
    <span class="article-cover__shade"></span>
    <span class="article-cover__grid" aria-hidden="true"></span>
    <span class="article-cover__scan" aria-hidden="true"></span>
    <span class="article-cat-pill" style="--pill:${cat.hue}">${esc(cat.short)}</span>
    <span class="article-format-pill">${fmt}</span>
    <span class="article-cover__angle">${esc(article.angle)}</span>
    <span class="article-play${playable ? " article-play--on" : ""}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg></span>
  </div>`;
}

/* ---------- Blog UI: previews, filters, pagination, reader ---------- */
const blogState = { cat: "all", q: "", page: 1, pageSize: 12, initialized: false };
const PIN_KEY = "cw-fav-articles";
function pinnedArticles() { try { const v = JSON.parse(localStorage.getItem(PIN_KEY) || "[]"); return new Set(Array.isArray(v) ? v : []); } catch (e) { return new Set(); } }
function togglePinArticle(id) {
  const pins = pinnedArticles();
  pins.has(id) ? pins.delete(id) : pins.add(id);
  try { localStorage.setItem(PIN_KEY, JSON.stringify([...pins])); } catch (e) { /* ignore quota */ }
  document.querySelectorAll('[data-pin-article="' + id + '"]').forEach((b) => { b.textContent = pins.has(id) ? "★ Pinned" : "☆ Pin"; });
  renderBlogFilters(); renderBlogGrid();
  return pins.has(id);
}
function articlePreviewSvg(article, large = false) {
  const rand = seeded(article.id);
  const gid = "g-" + article.id.replace(/[^a-z0-9-]/gi, "");
  const cat = BLOG_CATEGORIES[article.category] || BLOG_CATEGORIES.reels;
  const W = large ? 880 : 640, H = large ? 420 : 360;
  const shapes = [];
  for (let i = 0; i < 7; i++) {
    const cx = Math.round(rand() * W), cy = Math.round(rand() * H), r = 14 + Math.round(rand() * 54), delay = (rand() * 3).toFixed(1);
    shapes.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(255,255,255,${(0.05 + rand() * 0.12).toFixed(2)})"><animate attributeName="cy" values="${cy};${Math.max(20, cy - 26)};${cy}" dur="4s" begin="${delay}s" repeatCount="indefinite"/></circle>`);
  }
  let motif = "";
  if (article.category === "reels" || article.category === "youtube") {
    motif = `<rect x="${W * .38}" y="${H * .16}" width="${W * .24}" height="${H * .68}" rx="18" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="5"/><path d="M ${W * .48} ${H * .42} L ${W * .56} ${H * .5} L ${W * .48} ${H * .58} Z" fill="#fff"/>`;
  } else if (article.category === "branding") {
    motif = `<circle cx="${W * .5}" cy="${H * .48}" r="${H * .25}" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="6"/><text x="${W * .5}" y="${H * .54}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-size="${Math.round(H * .28)}" font-weight="800" fill="#fff">NR</text>`;
  } else if (article.category === "ai") {
    motif = `<g stroke="rgba(255,255,255,.75)" stroke-width="3">${[0, 1, 2, 3, 4].map((i) => `<line x1="${W * (.2 + i * .15)}" y1="${H * (.3 + (i % 2) * .35)}" x2="${W * (.35 + i * .13)}" y2="${H * (.62 - (i % 3) * .12)}"/>`).join("")}</g><g fill="#fff">${[0, 1, 2, 3, 4].map((i) => `<circle cx="${W * (.2 + i * .15)}" cy="${H * (.3 + (i % 2) * .35)}" r="10"><animate attributeName="r" values="8;13;8" dur="2.4s" begin="${i * .3}s" repeatCount="indefinite"/></circle>`).join("")}</g>`;
  } else if (article.category === "seo") {
    motif = [0.25, 0.45, 0.68, 0.88].map((f, i) => `<rect x="${W * (.22 + i * .16)}" y="${H * (0.78 - f * .45)}" width="${W * .09}" height="${H * f * .45}" rx="8" fill="rgba(255,255,255,.85)"><animate attributeName="height" values="${H * f * .45};${H * f * .55};${H * f * .45}" dur="3s" begin="${i * .4}s" repeatCount="indefinite"/></rect>`).join("");
  } else if (article.category === "local") {
    motif = `<path d="M ${W * .5} ${H * .2} C ${W * .38} ${H * .38} ${W * .42} ${H * .58} ${W * .5} ${H * .78} C ${W * .58} ${H * .58} ${W * .62} ${H * .38} ${W * .5} ${H * .2} Z" fill="rgba(255,255,255,.9)"/><circle cx="${W * .5}" cy="${H * .46}" r="${H * .07}" fill="${cat.hue}"/>`;
  } else if (article.category === "design") {
    motif = [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${W * (.18 + (i % 3) * .22)}" y="${H * (.24 + Math.floor(i / 3) * .3)}" width="${W * .16}" height="${H * .2}" rx="10" fill="rgba(255,255,255,${i % 2 ? ".28" : ".68"})"><animate attributeName="opacity" values="1;.55;1" dur="2.8s" begin="${i * .25}s" repeatCount="indefinite"/></rect>`).join("");
  } else {
    motif = `<rect x="${W * .32}" y="${H * .18}" width="${W * .36}" height="${H * .64}" rx="14" fill="rgba(255,255,255,.92)"/><path d="M ${W * .4} ${H * .38} h ${W * .2} M ${W * .4} ${H * .5} h ${W * .2} M ${W * .4} ${H * .62} h ${W * .13}" stroke="${cat.hue}" stroke-width="7" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(article.short)} visual preview: ${esc(article.topic)}" class="ncw-article-svg">
    <defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E78FF"/><stop offset="52%" stop-color="#6C3CE9"/><stop offset="100%" stop-color="#D41EE8"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#${gid})"/>
    ${shapes.join("")}
    ${motif}
    <text x="24" y="${H - 24}" font-family="Sora, sans-serif" font-size="15" font-weight="700" fill="rgba(255,255,255,.95)">${esc(article.short.toUpperCase())} • ${esc(article.format.toUpperCase())}</text>
    <text x="${W - 24}" y="${H - 24}" text-anchor="end" font-family="Sora, sans-serif" font-size="13" fill="rgba(255,255,255,.8)">${esc(article.readMins)} MIN READ</text>
  </svg>`;
}
function filteredArticles() {
  if (blogState.q && window.CWFuzzy) {
    const fused = window.CWFuzzy.articles(NCW_BLOG_ARTICLES, blogState.q);
    if (fused) return fused.filter((a) => blogState.cat === "all" || (blogState.cat === "pinned" ? pinnedArticles().has(a.id) : a.category === blogState.cat));
  }
  return NCW_BLOG_ARTICLES.filter((a) => {
    if (blogState.cat === "pinned" ? !pinnedArticles().has(a.id) : blogState.cat !== "all" && a.category !== blogState.cat) return false;
    if (!blogState.q) return true;
    const hay = `${a.title} ${a.excerpt} ${a.categoryLabel} ${a.tags.join(" ")} ${a.audience} ${a.topic} ${a.angle}`.toLowerCase();
    return blogState.q.split(/\s+/).every((w) => hay.includes(w));
  });
}
function renderBlogFilters() {
  const wrap = $("#blog-filters"); if (!wrap) return;
  const counts = { all: NCW_BLOG_ARTICLES.length };
  NCW_BLOG_ARTICLES.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });
  wrap.innerHTML = `<button type="button" class="chip ${blogState.cat === "all" ? "chip--active" : ""}" data-blog-cat="all">All <span class="ncw-count">${counts.all}</span></button>` + `<button type="button" class="chip ${blogState.cat === "pinned" ? "chip--active" : ""}" data-blog-cat="pinned">★ Pinned <span class="ncw-count">${pinnedArticles().size}</span></button>` + Object.entries(BLOG_CATEGORIES).map(([id, cat]) => `<button type="button" class="chip ${blogState.cat === id ? "chip--active" : ""}" data-blog-cat="${id}">${esc(cat.short)} <span class="ncw-count">${counts[id] || 0}</span></button>`).join("");
  $$("[data-blog-cat]", wrap).forEach((b) => b.addEventListener("click", () => { blogState.cat = b.dataset.blogCat; blogState.page = 1; renderBlogFilters(); renderBlogGrid(); }));
}
function ensurePageSizeControl() {
  const toolbar = $(".blog-toolbar"); if (!toolbar || $("#blog-page-size")) return;
  const row = document.createElement("div"); row.className = "ncw-blog-size-row";
  row.innerHTML = `<label for="blog-page-size">Per page</label><select id="blog-page-size" aria-label="Articles per page"><option value="12" selected>12</option><option value="24">24</option><option value="48">48</option><option value="10">10</option><option value="20">20</option><option value="50">50</option></select><span data-blog-result-count></span>`;
  toolbar.appendChild(row);
  $("#blog-page-size").addEventListener("change", (e) => { blogState.pageSize = Number(e.target.value); blogState.page = 1; renderBlogGrid(); });
}
function renderBlogGrid() {
  const grid = $("#blog-grid"); if (!grid) return;
  const list = filteredArticles(); const pages = Math.max(1, Math.ceil(list.length / blogState.pageSize)); blogState.page = clamp(blogState.page, 1, pages);
  const start = (blogState.page - 1) * blogState.pageSize; const pageItems = list.slice(start, start + blogState.pageSize);
  const countEl = $("[data-blog-result-count]"); if (countEl) countEl.textContent = `${list.length} articles`;
  grid.innerHTML = pageItems.length ? pageItems.map((a, i) => `<article class="article-card${i === 0 ? " article-card--feature" : ""}" tabindex="0" role="button" data-article-id="${esc(a.id)}" aria-label="Read: ${esc(a.title)}">
    ${articleCover(a, false, i === 0)}
    <div class="article-body"><div class="article-meta"><span>${esc(a.short)}</span><span>${esc(a.date)}</span><span>${a.readMins} min</span></div><h3>${esc(a.title)}</h3><p>${esc(a.excerpt)}</p><span class="ncw-read-link">Read article →</span></div>
  </article>`).join("") : `<div class="ncw-empty">No articles match that search. Try “reels”, “logo”, “SEO” or “pricing”.</div>`;
  renderBlogPagination(pages);
}
function renderBlogPagination(pages) {
  const wrap = $("#blog-pagination"); if (!wrap) return;
  if (pages <= 1) { wrap.innerHTML = ""; return; }
  const nums = new Set([1, pages, blogState.page - 1, blogState.page, blogState.page + 1].filter((n) => n >= 1 && n <= pages));
  let last = 0; const buttons = [];
  [...nums].sort((a, b) => a - b).forEach((n) => { if (last && n - last > 1) buttons.push(`<span class="ncw-page-ellipsis">…</span>`); buttons.push(`<button type="button" data-page="${n}" class="${n === blogState.page ? "active" : ""}" aria-label="Page ${n}" ${n === blogState.page ? 'aria-current="page"' : ""}>${n}</button>`); last = n; });
  wrap.innerHTML = `<button type="button" data-page="${blogState.page - 1}" ${blogState.page === 1 ? "disabled" : ""}>← Prev</button>${buttons.join("")}<button type="button" data-page="${blogState.page + 1}" ${blogState.page === pages ? "disabled" : ""}>Next →</button>`;
  $$("[data-page]", wrap).forEach((b) => b.addEventListener("click", () => { blogState.page = clamp(Number(b.dataset.page), 1, pages); renderBlogGrid(); $("#blog")?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
}
function toolNameById(id) { const t = (window.CWTools?.tools || []).find((x) => x.id === id); return t ? t.name : String(id).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()); }
function openArticle(articleOrId) {
  const article = typeof articleOrId === "object" ? articleOrId : NCW_BLOG_ARTICLES.find((a) => a.id === articleOrId || slugify(a.title) === slugify(String(articleOrId)));
  const modal = $("#blog-modal"), body = $("#blog-modal-body"); if (!article || !modal || !body) return false;
  const related = NCW_BLOG_ARTICLES.filter((a) => a.category === article.category && a.id !== article.id).slice(0, 3);
  const articleUrl = articleCanonical(article);
  body.innerHTML = `
    <div class="reader-progress" aria-hidden="true"><i></i></div>
    <div class="ncw-article-preview">${articleCover(article, true)}</div>
    <div class="article-meta"><span>${esc(article.categoryLabel)}</span><span>${esc(article.date)}</span><span>${article.readMins} min read</span><button type="button" class="chip chip--copy" data-copy="${esc(articleUrl)}" data-copy-msg="Article link copied">Copy link</button><button type="button" class="chip chip--copy" data-pin-article="${esc(article.id)}">${pinnedArticles().has(article.id) ? "★ Pinned" : "☆ Pin"}</button></div>
    <h2>${esc(article.title)}</h2>
    <p class="ncw-article-excerpt">${esc(article.excerpt)}</p>
    <div class="blog-takeaways"><h4>Key takeaways</h4><ul>${article.takeaways.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
    ${article.sections.map((s) => `<h3>${esc(s.heading)}</h3><p>${esc(s.body)}</p>`).join("")}
    <h3>Action checklist</h3><ul>${article.checklist.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    ${articleGallery(article)}
    <div class="ncw-related-tools"><h3>Try the matching free tools</h3><div class="ncw-chip-row">${article.tools.map((id) => `<a class="chip" href="/tools/?tool=${encodeURIComponent(id)}" target="_blank" rel="noopener">${esc(toolNameById(id))} ↗</a>`).join("")}</div></div>
    <div class="ncw-article-cta"><p>Want this done for your brand? Send the article title and your goal — Natwar will reply with a quote path.</p><a class="btn btn--primary btn--small" target="_blank" rel="noopener" href="https://wa.me/919241111191?text=${encodeURIComponent(`Hi Natwar, I read “${article.title}” and want help with ${article.topic} for ${article.audience}.`)}">Continue on WhatsApp</a></div>
    ${related.length ? `<div class="ncw-related"><h3>Related reading</h3>${related.map((r) => `<button type="button" class="ncw-related-card" data-open-article="${esc(r.id)}"><strong>${esc(r.title)}</strong><span>${esc(r.excerpt)}</span></button>`).join("")}</div>` : ""}`;
  modal.hidden = false; document.body.style.overflow = "hidden";
  const share = $("#blog-modal-share"); if (share) share.href = `https://wa.me/?text=${encodeURIComponent(`${article.title} — NR Visual Studio\n${articleUrl}`)}`;
  document.querySelector("#ncw-blog-schema")?.remove();
  const script = document.createElement("script"); script.type = "application/ld+json"; script.id = "ncw-blog-schema";
  script.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.excerpt,
    image: BLOG_SEO.ogImage,
    author: { "@type": "Person", "@id": `${SEO_ORIGIN}/#person`, name: "Natwar Singh Rathore", url: SEO_ORIGIN + "/" },
    publisher: { "@type": "Organization", "@id": `${SEO_ORIGIN}/#business`, name: "Natwar Rathore Creative World", logo: { "@type": "ImageObject", url: `${SEO_ORIGIN}/media/nr-logo.webp` } },
    datePublished: article.date,
    dateModified: article.date,
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    articleSection: article.categoryLabel,
    inLanguage: "en-IN",
    keywords: article.tags.join(", ")
  });
  document.head.appendChild(script);
  setArticleSeo(article);
  history.replaceState(null, "", "?article=" + article.id);
  setTimeout(() => $("#blog-modal-close")?.focus({ preventScroll: true }), 30);
  body.scrollTop = 0;
  return true;
}
function closeArticle() {
  const modal = $("#blog-modal"); if (modal) modal.hidden = true;
  document.body.style.overflow = "";
  document.querySelector("#ncw-blog-schema")?.remove();
  history.replaceState(null, "", location.pathname + "#blog");
  resetArticleSeo();
}
function findArticle(query) {
  if (!query) return null; const q = String(query).toLowerCase();
  return NCW_BLOG_ARTICLES.find((a) => a.id === query || a.title.toLowerCase() === q) || NCW_BLOG_ARTICLES.find((a) => `${a.title} ${a.topic} ${a.audience} ${a.angle} ${a.tags.join(" ")}`.toLowerCase().includes(q)) || null;
}
function filterBlogs(cat) {
  if (cat !== "all" && cat !== "pinned" && !BLOG_CATEGORIES[cat]) return;
  blogState.cat = cat; blogState.page = 1; renderBlogFilters(); renderBlogGrid();
}
function initBlogs() {
  if (blogState.initialized) return; blogState.initialized = true;
  ensurePageSizeControl(); renderBlogFilters(); renderBlogGrid();
  const search = $("#blog-search");
  if (search) { let t; search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { blogState.q = search.value.trim().toLowerCase(); blogState.page = 1; renderBlogGrid(); }, 120); }); }
  const grid = $("#blog-grid");
  if (grid) {
    grid.addEventListener("click", (e) => { const card = e.target.closest("[data-article-id]"); if (card) openArticle(card.dataset.articleId); });
    grid.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-article-id]")) { e.preventDefault(); openArticle(e.target.dataset.articleId); } });
  }
  $("#blog-modal-close")?.addEventListener("click", closeArticle);
  $(".blog-modal__backdrop")?.addEventListener("click", closeArticle);
  $("#blog-modal-body")?.addEventListener("click", (e) => {
    const copy = e.target.closest("[data-copy]");
    if (copy) {
      try { navigator.clipboard?.writeText(copy.dataset.copy || "").then(() => { const old = copy.textContent; copy.textContent = "✓ Copied"; setTimeout(() => { copy.textContent = old; }, 1600); }); } catch (_) {}
      return;
    }
    const pin = e.target.closest("[data-pin-article]"); if (pin) { togglePinArticle(pin.dataset.pinArticle); return; }
    const toggle = e.target.closest("[data-preview-toggle]");
    if (toggle) { const svg = $(".ncw-article-svg", e.currentTarget.parentElement) || $(".ncw-article-svg", $("#blog-modal-body")); const rootSvg = $("[data-preview-toggle]", $("#blog-modal-body"))?.closest(".ncw-article-preview")?.querySelector("svg") || svg; if (rootSvg?.pauseAnimations) { const paused = rootSvg.animationsPaused?.(); if (paused) { rootSvg.unpauseAnimations(); toggle.textContent = "Pause motion preview"; } else { rootSvg.pauseAnimations(); toggle.textContent = "Play motion preview"; } } return; }
    const toolBtn = e.target.closest("[data-open-tool]"); if (toolBtn) { e.preventDefault(); closeArticle(); setTimeout(() => window.CWTools?.openTool(toolBtn.dataset.openTool), 60); return; }
    const rel = e.target.closest("[data-open-article]"); if (rel) openArticle(rel.dataset.openArticle);
  });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#blog-modal")?.hidden) closeArticle(); });
  if (location.hash.startsWith("#article-")) setTimeout(() => openArticle(location.hash.slice(9)), 200);
  try {
    const searchParams = new URL(location.href).searchParams;
    const deepArticle = searchParams.get("article");
    if (deepArticle && !searchParams.get("tool")) setTimeout(() => openArticle(deepArticle), 220);
    const catParam = searchParams.get("cat");
    if (catParam) filterBlogs(catParam);
  } catch (e) { /* ignore malformed URLs */ }
}
/* Broken-image fallback (no inline handlers, CSP-safe).
   A failed cover must not become a hole or a stray logo — it becomes an
   on-brand editorial plate: a deterministic gradient in the category hue with
   the label set in the site's own type, so the grid never breaks rhythm. */
function coverPlate(label, hue) {
  const a = hue || "#6C3CE9";
  const safe = String(label || "NR").replace(/[<>&"']/g, "").slice(0, 46);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" role="img" aria-label="${safe}">
    <defs>
      <linearGradient id="p" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="#171A24"/><stop offset="1" stop-color="#0B0C12"/>
      </linearGradient>
      <pattern id="g" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M48 0H0v48" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="960" height="540" fill="url(#p)"/>
    <rect width="960" height="540" fill="url(#g)"/>
    <circle cx="838" cy="96" r="150" fill="rgba(255,255,255,.06)"/>
    <rect x="56" y="60" width="46" height="3" fill="rgba(255,255,255,.55)"/>
    <text x="56" y="300" fill="#fff" font-family="Sora,Arial,sans-serif" font-size="40" font-weight="700">${safe}</text>
    <text x="56" y="344" fill="rgba(255,255,255,.62)" font-family="ui-monospace,Menlo,monospace" font-size="17" letter-spacing="5">NR VISUAL STUDIO · HISAR</text>
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
document.addEventListener("error", (event) => {
  const img = event.target;
  if (!img || img.tagName !== "IMG" || img.dataset.blogFallbackApplied === "1") return;
  img.dataset.blogFallbackApplied = "1";
  const cover = img.closest(".article-cover");
  const hue = cover ? getComputedStyle(cover).getPropertyValue("--pill").trim() : "";
  const label = img.dataset.fallbackLabel || img.alt || "NR Visual Studio";
  img.src = coverPlate(label, hue);
  img.removeAttribute("srcset");
}, true);
function sweepBlogImages(scope = document) {
  scope.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.dataset.blogFallbackApplied !== "1") {
      img.dataset.blogFallbackApplied = "1";
      const cover = img.closest(".article-cover");
      const hue = cover ? getComputedStyle(cover).getPropertyValue("--pill").trim() : "";
      img.src = coverPlate(img.dataset.fallbackLabel || img.alt || "NR Visual Studio", hue);
      img.removeAttribute("srcset");
    }
  });
}
document.addEventListener("DOMContentLoaded", () => sweepBlogImages(), { once: true });
window.addEventListener("load", () => sweepBlogImages(), { once: true });
setTimeout(() => sweepBlogImages(), 2500);

window.CWBlogs = { articles: NCW_BLOG_ARTICLES, categories: BLOG_CATEGORIES, openArticle, closeArticle, findArticle, filterBlogs, renderBlogGrid, cover: articleCover, photo: blogPhoto };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initBlogs, { once: true }); else initBlogs();
