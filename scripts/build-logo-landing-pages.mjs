#!/usr/bin/env node
/**
 * Generates 10 dedicated, static, high-intent commercial logo design landing pages:
 *   5 markets:    usa, uk, australia, canada, dubai-uae
 *   5 industries: dental-clinic, cafe-restaurant, real-estate, contractors, saas-startup
 *
 * Run: node scripts/build-logo-landing-pages.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://natwarrathore.in";
const CSS_VER_BLOG = "20261228b";
const CSS_VER_LOGO = "20261228d";

const MARKET_HREFLANGS = [
  { lang: "en", href: `${ORIGIN}/logo-design/` },
  { lang: "en-us", href: `${ORIGIN}/logo-design/usa/` },
  { lang: "en-gb", href: `${ORIGIN}/logo-design/uk/` },
  { lang: "en-au", href: `${ORIGIN}/logo-design/australia/` },
  { lang: "en-ca", href: `${ORIGIN}/logo-design/canada/` },
  { lang: "en-ae", href: `${ORIGIN}/logo-design/dubai-uae/` },
  { lang: "x-default", href: `${ORIGIN}/logo-design/` }
];

const PAGES = [
  // ---------- 5 MARKET PAGES ----------
  {
    slug: "usa",
    group: "market",
    label: "United States",
    tag: "USD · ET/CT/PT",
    hreflang: true,
    ogLocale: "en_US",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "Custom Logo Design USA — Packages from $99 | Natwar Rathore",
    description: "Custom vector logo design for US startups, clinics, cafés & contractors from $99. 24–48h concepts, AI/SVG/EPS/PDF master files, 100% IP transfer & ET/CT/PT overlap.",
    kicker: "Logo Design · United States (ET / CT / PT)",
    h1Start: "Custom logo design for US businesses, ",
    h1Em: "shipped in 24–72 hours.",
    lede: "Fixed-price vector logos and complete brand identity kits for American founders, clinics, restaurants, real-estate teams and home-service contractors. Direct senior direction — zero agency retainers, zero recycled templates, 100% trademark-ready copyright transfer.",
    heroImg: "/media/blog/usa-market.webp",
    heroAlt: "Custom logo design sketches and brand identity presentation for US businesses",
    guideHref: "/blog/?article=logo-design-packages-for-uk-us-australian-uae-brands",
    guideTitle: "Read: Remote Logo Process for US & Global Brands",
    areaServed: { "@type": "Country", name: "United States" },
    waText: "Hi Natwar, I'm in the United States and want a custom logo design package quote ($99/$249/$499). My business name and state are:",
    bulletsHeading: "Built for US print, signage & digital standards",
    bullets: [
      "Morning/midday overlap across Eastern (ET), Central (CT) and Pacific (PT) time zones",
      "CMYK PDF & outlined AI/EPS files ready for US printers (VistaPrint, Moo, local sign shops)",
      "Trademark-ready original vector construction — no Canva icons, no stock clip-art",
      "Fixed USD pricing with 50% milestone deposit and 50% on final approval"
    ],
    deliverablesHeading: "What US clients receive in the final ZIP",
    deliverables: [
      "Primary logo, horizontal lockup, stacked version and square favicon/app icon",
      "Editable Adobe Illustrator (AI), SVG, EPS, transparent PNG and print-ready PDF",
      "Colour palette sheet with HEX, RGB, CMYK and Pantone match notes",
      "Typography pairing notes and practical brand usage sheet for staff & web devs"
    ],
    marks: [
      { file: "delaware-blu.webp", alt: "Delaware Blu Salon and Spa logo mark", light: true },
      { file: "cenetric.webp", alt: "Cenetric gradient wordmark" },
      { file: "frontline.webp", alt: "Frontline wordmark with red counter", light: true },
      { file: "global-alternative-funds.webp", alt: "Global Alternative Funds emblem" },
      { file: "josh-barker.webp", alt: "Josh Barker geometric monogram", light: true },
      { file: "carbon.webp", alt: "Carbon metallic wordmark" }
    ],
    faqs: [
      {
        q: "How much does a custom logo cost for a US small business?",
        a: "Fixed packages start at $99 USD (Starter Logo Pack: 2 concepts in 24–48h), $249 USD (Brand Identity System: 3–4 concepts, full AI/SVG/EPS/PDF suite, social kit & brand sheet), and $499 USD (Complete Brand with print, signage & pitch deck lockups)."
      },
      {
        q: "Do I get full US trademark and commercial ownership?",
        a: "Yes. Every mark is drawn from scratch as original vector artwork. Upon final payment, 100% commercial copyright and editable master files transfer directly to you for USPTO filing, packaging, signage and web use."
      },
      {
        q: "How do time zones and feedback work from the US?",
        a: "Concepts and revisions run asynchronously on WhatsApp and email with daily overlap for ET/CT mornings, so you review fresh iterations over coffee without waiting days for agency calls."
      },
      {
        q: "What payment methods are accepted in USD?",
        a: "You can settle the 50/50 milestone in USD via Wise, international bank transfer (SWIFT) or card/PayPal invoice links sent directly with your Order ID."
      }
    ]
  },
  {
    slug: "uk",
    group: "market",
    label: "United Kingdom",
    tag: "GBP · GMT/BST",
    hreflang: true,
    ogLocale: "en_GB",
    currencyCode: "GBP",
    starterPrice: "£79",
    systemPrice: "£199",
    proPrice: "£399",
    title: "Custom Logo Design UK — Fixed Packages from £79 | Natwar Rathore",
    description: "Fixed-price custom logo & brand identity packages for UK startups, clinics, cafés & trades from £79. GMT/BST overlap, UK print-ready vector files & 100% IP transfer.",
    kicker: "Logo Design · United Kingdom (GMT / BST)",
    h1Start: "Custom logo design for UK businesses, ",
    h1Em: "from £79 fixed.",
    lede: "Strategy-first logo and brand identity packages for British startups, high-street clinics, coffee shops, salons and trades. Clear GBP quotes, morning & afternoon GMT/BST overlap, vector files built for UK printers and signwriters, and 100% IP ownership.",
    heroImg: "/media/blog/uk-startups.webp",
    heroAlt: "Brand identity guidelines and logo design system prepared for UK startups",
    guideHref: "/blog/?article=logo-and-brand-packages-for-uk-startups-pricing-and-files",
    guideTitle: "Read: UK Startup Logo Pricing & Print Files Guide",
    areaServed: { "@type": "Country", name: "United Kingdom" },
    waText: "Hi Natwar, I'm in the UK and want a fixed GBP logo design quote (£79/£199/£399). My business name and city are:",
    bulletsHeading: "Built for UK high-street, print & startup standards",
    bullets: [
      "Direct working overlap with London, Manchester, Birmingham & Edinburgh (GMT/BST)",
      "Print-ready CMYK PDFs with bleed/outlined fonts ready for UK signwriters & printers",
      "Clean, scalable marks suited for fascia boards, vans, workwear embroidery & Shopify",
      "Fixed GBP quotes with 50% deposit to start and 50% only after final sign-off"
    ],
    deliverablesHeading: "Complete file pack for UK suppliers",
    deliverables: [
      "Primary wordmark/emblem, stacked lockup, dark/light variants & favicon suite",
      "Editable AI, SVG, EPS vector source files + transparent PNGs for web & socials",
      "HEX/RGB/CMYK colour specification sheet for printers and web developers",
      "Clear-space, minimum-size and typography pairing guide on one clean brand sheet"
    ],
    marks: [
      { file: "silva-hunt.webp", alt: "Silva Hunt ligature identity mark", light: true },
      { file: "voy.webp", alt: "VOY symmetrical wing emblem" },
      { file: "planete-zen.webp", alt: "Planete Zen and Sens circular emblem" },
      { file: "away-studio.webp", alt: "Away Studio wordmark", light: true },
      { file: "phoenixx.webp", alt: "Phoenixx monogram mark" },
      { file: "lmx.webp", alt: "LMX modern wordmark", light: true }
    ],
    faqs: [
      {
        q: "How much does a logo design package cost in the UK?",
        a: "Starter Logo Pack is £79 (2 concepts in 24–48h, SVG/PNG/PDF), Brand Identity System is £199 (3–4 concepts, full AI/SVG/EPS/PDF suite, social kit & brand sheet), and Complete Brand is £399 (5 concepts, stationery, signage & multi-surface rollout)."
      },
      {
        q: "Will my UK signwriter or embroidery shop be able to use these files?",
        a: "Yes. Every delivery includes clean, flattened + editable vector AI, EPS and SVG files alongside CMYK PDFs — the exact formats UK signmakers, print shops and uniform embroiderers ask for."
      },
      {
        q: "How quickly do I see first concepts?",
        a: "First custom concepts arrive within 24–48 hours of confirming your brief and 50% milestone deposit, with full identity suites wrapped in 48–72 hours."
      },
      {
        q: "Do I own full copyright to register the mark with UKIPO?",
        a: "Yes. All artwork is custom-drawn from scratch with zero stock icons or templates, and full commercial copyright transfers to your business on completion."
      }
    ]
  },
  {
    slug: "australia",
    group: "market",
    label: "Australia",
    tag: "AUD · AEST/AEDT",
    hreflang: true,
    ogLocale: "en_AU",
    currencyCode: "AUD",
    starterPrice: "A$149",
    systemPrice: "A$375",
    proPrice: "A$749",
    title: "Custom Logo Design Australia — From A$149 | Natwar Rathore",
    description: "Custom vector logos & brand identity kits for Australian cafés, clinics, tradies & startups from A$149. AEST/AEDT overlap, signage-ready AI/SVG/EPS files & 100% IP.",
    kicker: "Logo Design · Australia (AEST / AEDT)",
    h1Start: "Custom logo design for Australian brands, ",
    h1Em: "from A$149 fixed.",
    lede: "Clear, signage-ready logos and brand identity packages for Australian clinics, cafés, tradies, real-estate agencies and founders across Sydney, Melbourne, Brisbane and Perth. Fixed AUD quotes, daily AEST/AEDT overlap and full editable vector ownership.",
    heroImg: "/media/blog/australia-brands.webp",
    heroAlt: "Custom logo design and colour system prepared for Australian local brands",
    guideHref: "/blog/?article=logo-and-brand-design-costs-in-australia-packages-and-timelines",
    guideTitle: "Read: Logo Design Costs & Timelines in Australia",
    areaServed: { "@type": "Country", name: "Australia" },
    waText: "Hi Natwar, I'm in Australia and want a fixed AUD logo design quote (A$149/A$375/A$749). My business name and city are:",
    bulletsHeading: "Built for Australian tradies, clinics & local brands",
    bullets: [
      "Strong working-hour overlap with Sydney, Melbourne, Brisbane (AEST/AEDT) & Perth",
      "High-contrast marks engineered for ute wraps, shopfront awnings, uniforms & cups",
      "Vector AI/EPS/SVG + CMYK PDFs ready for local Australian signwriters & printers",
      "Transparent AUD pricing — 50% deposit to start, 50% only after approval"
    ],
    deliverablesHeading: "Everything needed to launch across print & web",
    deliverables: [
      "Primary logo, icon mark, horizontal & stacked lockups + light/dark colourways",
      "Editable AI, SVG, EPS master files, transparent PNGs & print-ready CMYK PDFs",
      "Practical brand sheet with exact HEX, RGB, CMYK values & font pairings",
      "Favicon & social profile exports ready for Instagram, Google Business & Shopify"
    ],
    marks: [
      { file: "brisbane-ot.webp", alt: "Brisbane Occupational Therapy logo mark", light: true },
      { file: "saiko.webp", alt: "Saiko botanical emblem", light: true },
      { file: "dolphin-boats.webp", alt: "Dolphin Boats emblem" },
      { file: "deg29.webp", alt: "29 degrees numeral mark" },
      { file: "midan.webp", alt: "Midan minimal mark" },
      { file: "blossom.webp", alt: "Blossom coffee and brand mark", light: true }
    ],
    faqs: [
      {
        q: "How much does a custom logo cost in Australia?",
        a: "Fixed packages are A$149 (Starter Logo Pack: 2 concepts in 24–48h), A$375 (Brand Identity System: 3–4 concepts, full vector suite, social kit & brand sheet), and A$749 (Complete Brand with signage, packaging & stationery specs)."
      },
      {
        q: "Will the logo stay sharp on ute wraps and hi-vis uniforms?",
        a: "Yes. Every concept is tested for bold single-colour readability and minimum stroke thickness so it cuts cleanly in vinyl, prints sharply on hi-vis workwear, and scales from a 16px favicon to a building sign."
      },
      {
        q: "How do I send feedback across time zones?",
        a: "Everything runs directly via WhatsApp or email with fast AEST/AEDT turnaround — first concepts land in 24–48 hours and refinements move daily until locked in."
      },
      {
        q: "Do I receive full copyright and editable files?",
        a: "Yes. You receive 100% commercial copyright transfer along with editable AI, SVG, EPS and PDF master files."
      }
    ]
  },
  {
    slug: "canada",
    group: "market",
    label: "Canada",
    tag: "USD / CAD · ET/PT",
    hreflang: true,
    ogLocale: "en_CA",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "Custom Logo Design Canada — From $99 USD | Natwar Rathore",
    description: "Custom vector logos for Canadian startups, clinics, cafés & contractors from $99 USD. Optional EN/FR bilingual lockups, 24–72h delivery & 100% IP.",
    kicker: "Logo Design · Canada (ET / MT / PT)",
    h1Start: "Custom logo design for Canadian brands, ",
    h1Em: "from $99 fixed.",
    lede: "Custom vector logos and brand identity systems for Canadian businesses across Toronto, Vancouver, Calgary, Ottawa and Montreal — including optional bilingual English/French lockups, fast 24–72h delivery and 100% commercial copyright transfer.",
    heroImg: "/media/blog/canada-market.webp",
    heroAlt: "Custom logo design mockup and stationery system for Canadian companies",
    guideHref: "/blog/?article=logo-design-packages-for-uk-us-australian-uae-brands",
    guideTitle: "Read: Remote Logo Process & Deliverables Guide",
    areaServed: { "@type": "Country", name: "Canada" },
    waText: "Hi Natwar, I'm in Canada and want a custom logo design package quote ($99/$249/$499 USD). My business name and province are:",
    bulletsHeading: "Built for Canadian startups, clinics & bilingual markets",
    bullets: [
      "Daily overlap with Toronto/Ottawa (ET) and morning handoffs for Vancouver/Calgary",
      "Optional balanced English/French bilingual lockups for Quebec & federal brands",
      "Print-ready CMYK PDFs & vector masters ready for Canadian printers & sign shops",
      "Fixed pricing with 50% milestone deposit and 50% only after final approval"
    ],
    deliverablesHeading: "Complete source files included",
    deliverables: [
      "Primary emblem/wordmark, horizontal & stacked lockups + dark/light variants",
      "Editable AI, SVG, EPS vector files + transparent PNGs & print-ready PDFs",
      "Colour palette sheet (HEX, RGB, CMYK) & clean typography pairing guide",
      "Social media profile, banner & website favicon exports ready to upload"
    ],
    marks: [
      { file: "a-square.webp", alt: "A.Square geometric monogram" },
      { file: "author-ready.webp", alt: "Author Ready monogram badge" },
      { file: "scandibuild.webp", alt: "Scandibuild wordmark and symbol" },
      { file: "trace.webp", alt: "Trace Body Rejuvenation logo", light: true },
      { file: "lakeshore.webp", alt: "Lakeshore gold starburst mark" },
      { file: "graces.webp", alt: "Graces identity mark", light: true }
    ],
    faqs: [
      {
        q: "Can you design a bilingual English and French logo for Canada?",
        a: "Yes. Our Complete Brand package ($499 USD) supports balanced bilingual lockups with clean spacing and optical alignment so English and French read naturally side-by-side or stacked."
      },
      {
        q: "How fast is delivery for Canadian clients?",
        a: "First 2–5 custom concepts arrive in 24–48 hours, with full brand identity suites delivered in 48–72 hours. Priority 24-hour rush delivery is available."
      },
      {
        q: "Are files compatible with Canadian printers and CIPO trademark filings?",
        a: "Yes. You receive clean, original AI, SVG, EPS and print-ready CMYK PDF master files suitable for signage, packaging and trademark submissions."
      },
      {
        q: "How do payments work from Canada?",
        a: "Pay securely in USD via Wise, SWIFT transfer or payment link (50% deposit to begin concepts, 50% upon approval before master file transfer)."
      }
    ]
  },
  {
    slug: "dubai-uae",
    group: "market",
    label: "Dubai & UAE",
    tag: "AED · Bilingual AR/EN",
    hreflang: true,
    ogLocale: "en_AE",
    currencyCode: "AED",
    starterPrice: "AED 365",
    systemPrice: "AED 915",
    proPrice: "AED 1,830",
    title: "Logo Design Dubai & UAE — Bilingual AR/EN from AED 365",
    description: "Custom bilingual Arabic & English logo design for Dubai, Abu Dhabi & UAE businesses from AED 365. Fast 24–72h delivery, fabrication-ready AI/SVG/EPS files & 100% IP.",
    kicker: "Logo Design · Dubai & UAE (GST · Bilingual AR/EN)",
    h1Start: "Custom & bilingual Arabic/English logos for ",
    h1Em: "Dubai & UAE brands.",
    lede: "Executive brand identity and balanced Arabic/English bilingual logo lockups for Dubai clinics, real-estate brokerages, cafés, consultancies and D2C launches. WhatsApp-first workflow across the Gulf working day, fabrication-ready vector files and fixed AED pricing.",
    heroImg: "/media/blog/dubai-uae.webp",
    heroAlt: "Luxury bilingual Arabic and English brand identity system for Dubai and UAE businesses",
    guideHref: "/blog/?article=branding-and-logo-packages-for-dubai-and-uae-businesses",
    guideTitle: "Read: Dubai & UAE Bilingual Logo Package Guide",
    areaServed: { "@type": "Country", name: "United Arab Emirates" },
    waText: "Hi Natwar, I'm in Dubai/UAE and need a custom or bilingual Arabic/English logo package quote. My business name is:",
    bulletsHeading: "Engineered for Dubai & GCC brand standards",
    bullets: [
      "Balanced Arabic & English bilingual lockups — checked for letterform proportions & joins",
      "Same-day WhatsApp overlap across Gulf Standard Time (GST / Dubai & Abu Dhabi)",
      "Supplier-ready vector files for acrylic signage, expo stands, vehicle wraps & gold foil",
      "Fixed AED quotes — 50% deposit to start, 50% only after final design approval"
    ],
    deliverablesHeading: "Built for UAE signage, packaging & trade licenses",
    deliverables: [
      "Bilingual AR/EN primary lockup, standalone icon emblem & dark/light gold/monochrome variants",
      "Editable AI, SVG, EPS vector source files + transparent PNGs & CMYK/Pantone print PDFs",
      "Exact HEX, RGB, CMYK palette, Arabic/English font pairings & clear-space brand sheet",
      "Ready-to-upload social kit, letterhead/invoice header & favicon suite"
    ],
    marks: [
      { file: "viceroy.webp", alt: "Viceroy luxury winged emblem" },
      { file: "eternelle.webp", alt: "Eternelle red and gold knotwork emblem" },
      { file: "eclatant.webp", alt: "Eclatant gold geometric monogram" },
      { file: "midan.webp", alt: "Midan sleek minimal brand mark" },
      { file: "valosa.webp", alt: "Valosa starburst luxury emblem" },
      { file: "obai.webp", alt: "Obai modern wordmark" }
    ],
    faqs: [
      {
        q: "Do you design bilingual Arabic and English logos for Dubai businesses?",
        a: "Yes. Our Complete Brand + Bilingual package (AED 1,830 / $499 USD) builds Arabic and English together as one unified system — matching visual weight, x-height and spacing instead of pasting translated text underneath."
      },
      {
        q: "Will the files work for Dubai signage fabricators and foil packaging?",
        a: "Yes. You receive clean outlined + editable AI, EPS, SVG and CMYK/Pantone PDF files formatted for acrylic storefront signs, exhibition booths, uniforms, vehicles and foil-stamped luxury boxes."
      },
      {
        q: "How fast can we launch a new UAE brand identity?",
        a: "First concepts arrive within 24–48 hours and complete identity systems wrap in 48–72 hours. Priority 24-hour rush concepts are available when you have a trade-license or launch deadline."
      },
      {
        q: "Do I receive full copyright and source files?",
        a: "Yes. 100% commercial copyright and every editable vector master file transfer directly to your company upon completion."
      }
    ]
  },

  // ---------- 5 INDUSTRY / NICHE PAGES ----------
  {
    slug: "dental-clinic",
    group: "industry",
    label: "Dental & Medical Clinics",
    tag: "Healthcare Branding",
    hreflang: false,
    ogLocale: "en_US",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "Dental & Medical Clinic Logo Design ($99+) | Natwar Rathore",
    description: "Trust-first logo design & brand identity for dental practices, physio & medical clinics from $99. Calm palettes, signage & scrub-ready vector files in 24–72h.",
    kicker: "Industry Specialty · Dental, Medical & Wellness Clinics",
    h1Start: "Dental & medical clinic logos built to ",
    h1Em: "earn patient trust.",
    lede: "Patients judge the professionalism of a clinic in two seconds — from the street fascia and Google Business listing to appointment cards and scrubbed uniforms. Get a calm, authoritative custom vector logo built specifically for healthcare trust.",
    heroImg: "/media/blog/dental-clinic.webp",
    heroAlt: "Calm modern dental and medical clinic visual identity example",
    guideHref: "/blog/?article=dental-and-medical-clinic-logo-design-patient-trust-guide",
    guideTitle: "Read: Dental & Medical Clinic Logo Design Guide",
    areaServed: "Worldwide",
    waText: "Hi Natwar, I run a dental / medical clinic and want a custom logo design quote. My clinic name and country are:",
    bulletsHeading: "Why healthcare logos need specialist restraint",
    bullets: [
      "Zero cliché clipart teeth or jagged crosses — refined geometry that feels calm & modern",
      "WCAG-friendly colour contrast so names stay legible on illuminated fascia signs & booking portals",
      "Embroidery-tested monograms that stitch cleanly on scrubs, lab coats & reception shirts",
      "Consistent identity across prescriptions, referral pads, Google Business Profile & Instagram"
    ],
    deliverablesHeading: "Clinic brand pack deliverables",
    deliverables: [
      "Primary horizontal signboard lockup, stacked reception emblem & small favicon icon",
      "Editable AI, SVG, EPS vector files, transparent PNGs & CMYK print/signage PDFs",
      "Healthcare trust colour palette (HEX/RGB/CMYK) & clean legible font pairing",
      "Optional stationery kit: appointment cards, letterhead & prescription pad layout"
    ],
    marks: [
      { file: "brisbane-ot.webp", alt: "Brisbane Occupational Therapy clinic emblem", light: true },
      { file: "trace.webp", alt: "Trace Body Rejuvenation medical wellness logo", light: true },
      { file: "planete-zen.webp", alt: "Planete Zen wellness circular mark" },
      { file: "aldealys.webp", alt: "Aldealy refined chevron emblem" },
      { file: "salis.webp", alt: "Salis clean healthcare identity mark" },
      { file: "delaware-blu.webp", alt: "Delaware Blu spa and clinic mark", light: true }
    ],
    faqs: [
      {
        q: "How do you avoid cliché dental or medical logo templates?",
        a: "Instead of stock tooth or stethoscope icons, we design custom monograms, subtle architectural arcs and calm typography that make your practice stand out as premium and established in your local suburb or city."
      },
      {
        q: "Will the logo work on outdoor illuminated clinic signs and scrubs?",
        a: "Yes. Every concept is tested in high-contrast monochrome at small embroidery sizes and wide horizontal fascia ratios before final vector export."
      },
      {
        q: "Can you include patient cards and clinic letterhead?",
        a: "Yes — add the Stationery & Print Kit (+$49) or pick the Complete Brand package ($499) for business cards, appointment reminders, prescription headers and signage specs."
      },
      {
        q: "How fast can we see concepts for a new clinic launch?",
        a: "First 2–4 original concepts arrive within 24–48 hours, with complete vector files delivered in 48–72 hours."
      }
    ]
  },
  {
    slug: "cafe-restaurant",
    group: "industry",
    label: "Cafés & Restaurants",
    tag: "Hospitality & Packaging",
    hreflang: false,
    ogLocale: "en_US",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "Café, Bakery & Restaurant Logo Design ($99+) | Natwar Rathore",
    description: "Custom logos & packaging-ready brand identity for cafés, coffee roasters, bakeries & restaurants from $99. Cup stamps, window vinyl & menu-ready vector files.",
    kicker: "Industry Specialty · Cafés, Bakeries & Restaurants",
    h1Start: "Café & restaurant identities built for ",
    h1Em: "cups, windows & shelves.",
    lede: "A great hospitality logo doesn't just live on Instagram — it has to stamp cleanly onto kraft coffee cups, shine in gold window vinyl, fit takeaway stickers, and look appetizing on delivery apps. Get a tactile, unforgettable mark in 24–72 hours.",
    heroImg: "/media/blog/cafe-bakery.webp",
    heroAlt: "Warm coffee shop and bakery brand identity with cups and signage",
    guideHref: "/blog/?article=bakery-and-coffee-shop-brand-identity-cups-windows-guide",
    guideTitle: "Read: Bakery & Café Identity Guide (Cups & Windows)",
    areaServed: "Worldwide",
    waText: "Hi Natwar, I'm launching a café / bakery / restaurant and want a custom logo quote. My brand name and city are:",
    bulletsHeading: "Tested for real hospitality touchpoints",
    bullets: [
      "Single-colour ink stamp versions that transfer sharply onto kraft cups, bags & pizza boxes",
      "Badge, circular seal & stacked lockups ideal for window vinyl, aprons & coffee bag labels",
      "High visibility at tiny square sizes on Uber Eats, DoorDash, Deliveroo & Google Maps",
      "Warm, heritage, artisanal or minimalist typography tailored to your dining concept"
    ],
    deliverablesHeading: "Hospitality launch kit deliverables",
    deliverables: [
      "Main wordmark, circular stamp badge, icon mark & dark/light/gold-foil variations",
      "Editable AI, SVG, EPS vector files, transparent PNGs & print-ready CMYK PDFs",
      "Packaging-friendly HEX/RGB/CMYK colour palette & menu typography system",
      "Social profile icons, banner graphics & sticker-ready outline files"
    ],
    marks: [
      { file: "blossom.webp", alt: "Blossom coffee bean ribbon logo", light: true },
      { file: "saiko.webp", alt: "Saiko artisanal identity mark", light: true },
      { file: "eternelle.webp", alt: "Eternelle classic ornamental emblem" },
      { file: "dolphin-mama.webp", alt: "Dolphin Mama illustrated line emblem" },
      { file: "bernadick.webp", alt: "Bernadick signature script identity" },
      { file: "looom.webp", alt: "Looom warm hospitality mark" }
    ],
    faqs: [
      {
        q: "Can my logo be turned into a rubber stamp for kraft takeaway cups and bags?",
        a: "Yes. Every hospitality package includes a bold, simplified single-colour stamp badge engineered with thick enough strokes so ink never bleeds on textured kraft paper."
      },
      {
        q: "Will the logo stay readable on food delivery apps?",
        a: "Yes — we supply a crisp compact icon/monogram version specifically sized for tiny Uber Eats, DoorDash, Deliveroo and Instagram profile avatars."
      },
      {
        q: "Can you also design labels, menu headers or packaging specs?",
        a: "Yes. Our Complete Brand package ($499) includes print-ready packaging, signage, menu header & sticker templates so your printer can run immediately."
      },
      {
        q: "How fast is turnaround before my soft opening?",
        a: "First custom concepts arrive in 24–48 hours and complete vector master packs ship in 48–72 hours (24h rush available)."
      }
    ]
  },
  {
    slug: "real-estate",
    group: "industry",
    label: "Real Estate & Architecture",
    tag: "Property & Luxury",
    hreflang: false,
    ogLocale: "en_US",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "Real Estate & Architecture Logo Design ($99+) | Natwar Rathore",
    description: "Refined custom logos & brand identity for real estate agencies, developers & architects from $99. Signage, hoarding & brochure-ready vector masters in 24–72h.",
    kicker: "Industry Specialty · Real Estate, Developers & Architecture",
    h1Start: "Real estate & architecture logos with ",
    h1Em: "instant authority.",
    lede: "High-value buyers decide whether to trust a brokerage or architectural studio before reading a single listing. Build a crisp, timeless geometric monogram or architectural wordmark ready for yard signs, site hoardings, investor decks and luxury brochures.",
    heroImg: "/media/blog/real-estate.webp",
    heroAlt: "Modern real estate and architecture firm brand identity signage and brochures",
    guideHref: "/blog/?article=real-estate-and-architecture-firm-branding-hoardings-brochures",
    guideTitle: "Read: Real Estate & Architecture Branding Guide",
    areaServed: "Worldwide",
    waText: "Hi Natwar, I need a custom logo for my real estate / architecture brand. Our firm name and country are:",
    bulletsHeading: "Engineered for property signage & high-ticket trust",
    bullets: [
      "Clean geometric monograms & refined serif/sans wordmarks — zero cliché roofline clip-art",
      "Weatherproof readability from passing cars on yard signs, directional boards & hoardings",
      "Dual lockup flexibility for parent developer brands + individual property projects",
      "Watermark-ready transparent PNGs for listing photos, drone walkthroughs & Reels"
    ],
    deliverablesHeading: "Brokerage & developer deliverables",
    deliverables: [
      "Primary architectural wordmark, standalone monogram emblem & watermark lockup",
      "Editable AI, SVG, EPS vector files, high-res transparent PNGs & CMYK print PDFs",
      "Luxury colour palette (monochrome, slate, gold/brass print notes) & font pairing",
      "Business card / brochure / pitch-deck cover guidelines in one clean Brand Sheet"
    ],
    marks: [
      { file: "aidealys.webp", alt: "Aidealys architectural outline emblem" },
      { file: "a-square.webp", alt: "A.Square minimal fine-line monogram" },
      { file: "global-alternative-funds.webp", alt: "Global Alternative Funds shard emblem" },
      { file: "viceroy.webp", alt: "Viceroy prestige real estate mark" },
      { file: "lakeshore.webp", alt: "Lakeshore refined property emblem" },
      { file: "sourcing-insights.webp", alt: "Sourcing Insights stacked monogram" }
    ],
    faqs: [
      {
        q: "How do you make a real estate logo stand out without generic house icons?",
        a: "We focus on architectural proportion, bespoke monogram ligatures and disciplined typography — the same cues used by boutique luxury brokerages and development groups in London, New York, Sydney and Dubai."
      },
      {
        q: "Can I get transparent watermark files for property photos and videos?",
        a: "Yes. Every package ships with crisp white, black and low-opacity transparent PNG/SVG watermarks ready for MLS photos, brochures and YouTube/Reels walkthroughs."
      },
      {
        q: "Do you offer bilingual Arabic/English lockups for Dubai developers?",
        a: "Yes. Choose the Complete Brand + Bilingual package ($499) for balanced AR/EN project and brokerage lockups formatted for UAE hoardings and sales galleries."
      },
      {
        q: "Do I own 100% copyright to all project and agency marks?",
        a: "Yes — full original vector source files and commercial copyright transfer directly upon completion."
      }
    ]
  },
  {
    slug: "contractors",
    group: "industry",
    label: "Home-Service Contractors",
    tag: "Trades & Truck Wraps",
    hreflang: false,
    ogLocale: "en_US",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "Contractor & Trades Logo Design ($99+) | Natwar Rathore",
    description: "Bold custom logo design for plumbers, roofers, electricians, HVAC & solar contractors from $99. Built for truck wraps, hi-vis uniforms & yard signs in 24–72h.",
    kicker: "Industry Specialty · Plumbers, Roofers, HVAC, Solar & Trades",
    h1Start: "Bold contractor logos readable at ",
    h1Em: "40 mph on a work truck.",
    lede: "Homeowners call the trade company that looks established, licensed and dependable. We design high-contrast, punchy badges and wordmarks engineered specifically for service vans, ute wraps, stitched polos, hard hats, yard signs and Google Local Services.",
    heroImg: "/media/blog/contractors.webp",
    heroAlt: "Contractor vehicle wrap, uniform and signboard brand identity system",
    guideHref: "/blog/?article=truck-wrap-uniform-logo-identity-plumbers-roofers-solar-contractors",
    guideTitle: "Read: Truck Wrap & Contractor Logo Identity Guide",
    areaServed: "Worldwide",
    waText: "Hi Natwar, I run a contracting / trade business and need a bold logo for trucks and uniforms. My company name and trade are:",
    bulletsHeading: "Built for vans, embroidery & fast local recall",
    bullets: [
      "Chunky, high-contrast letterforms engineered to be read inside 3 seconds in traffic",
      "Vinyl-cutter & embroidery-safe shapes — no fragile gradients or tiny unreadable text",
      "Strong trust palette pairing for white, dark or hi-vis service fleets",
      "Sharp circular badge icons for Google Business Profile, Yelp & estimate invoices"
    ],
    deliverablesHeading: "Fleet & uniform-ready files",
    deliverables: [
      "Primary horizontal truck-door lockup, compact badge emblem & single-colour stencil",
      "Editable AI, SVG, EPS vector files, transparent PNGs & print-ready CMYK PDFs",
      "Exact HEX/RGB/CMYK fleet wrap colour sheet & bold secondary font pairing",
      "Invoice header, estimate sheet & social profile graphics ready to drop in"
    ],
    marks: [
      { file: "frontline.webp", alt: "Frontline bold industrial wordmark", light: true },
      { file: "sport-company.webp", alt: "Sport Company slanted badge frame" },
      { file: "phoenixx.webp", alt: "Phoenixx sharp shield-style monogram" },
      { file: "body-fit.webp", alt: "Body Fit strong outlined B monogram" },
      { file: "deg29.webp", alt: "29 degrees bold high-contrast numeral mark" },
      { file: "lmx.webp", alt: "LMX compact industrial wordmark", light: true }
    ],
    faqs: [
      {
        q: "Will my local vehicle wrap shop accept these files?",
        a: "Yes. Vehicle wrap printers require clean, scalable vector AI, EPS or SVG files with outlined fonts — every contractor package delivers those exact master formats."
      },
      {
        q: "Can the logo be embroidered on work shirts, caps and hi-vis jackets?",
        a: "Yes. We build a simplified badge version with clean stroke spacing and limited colours so stitch shops produce crisp embroidery without blobbing."
      },
      {
        q: "How fast can we get concepts for a new trade truck launch?",
        a: "First 2–4 concepts arrive in 24–48 hours and full wrap/uniform-ready vector master files ship in 48–72 hours."
      },
      {
        q: "Do I own 100% copyright to use the logo across multiple trucks & crews?",
        a: "Yes — full commercial copyright transfers to your company so you can use it freely on unlimited vehicles, uniforms, invoices and ads."
      }
    ]
  },
  {
    slug: "saas-startup",
    group: "industry",
    label: "SaaS & Tech Startups",
    tag: "Product & Dark Mode",
    hreflang: false,
    ogLocale: "en_US",
    currencyCode: "USD",
    starterPrice: "$99",
    systemPrice: "$249",
    proPrice: "$499",
    title: "SaaS & Tech Startup Logo Design ($99+) | Natwar Rathore",
    description: "Sharp geometric logo & brand identity systems for SaaS, AI & tech startups from $99. Favicon-tested, dark-mode ready SVG/AI files & pitch deck lockups in 24–72h.",
    kicker: "Industry Specialty · SaaS, AI, Fintech & Tech Startups",
    h1Start: "Sharp SaaS & startup marks built for ",
    h1Em: "favicons & investor decks.",
    lede: "Your product logo lives at 16px inside browser tabs, inside dark-mode navbars, on GitHub READMEs, and across Series-A pitch slides. Get a geometric, scalable wordmark + app icon engineered for digital products from day one.",
    heroImg: "/media/blog/saas-startup.webp",
    heroAlt: "Modern SaaS and tech startup geometric logo system in dark and light mode",
    guideHref: "/blog/?article=b2b-and-saas-startup-wordmarks-favicon-legibility-dark-mode",
    guideTitle: "Read: SaaS Wordmark, Favicon & Dark-Mode Guide",
    areaServed: "Worldwide",
    waText: "Hi Natwar, I'm building a SaaS / tech startup and want a custom logo & icon package. My product name and URL are:",
    bulletsHeading: "Engineered for digital products & dark UI",
    bullets: [
      "Pixel-balanced app icons tested at 16px favicon, 32px tab, iOS/Android & Product Hunt sizes",
      "True dark-mode and light-mode colour variants with crisp SVG path optimization",
      "Modern geometric marks, node emblems & sharp typographic wordmarks — zero AI mush",
      "Investor-ready pitch deck cover lockups & Open Graph / X / LinkedIn launch kit"
    ],
    deliverablesHeading: "Developer & product-ready delivery",
    deliverables: [
      "Clean hand-optimized SVG icon + horizontal navbar wordmark + stacked badge",
      "Editable AI, SVG, EPS, transparent PNGs & complete favicon/app-icon sizes",
      "Design-token friendly HEX, RGB & dark/light contrast palette + UI font pairing",
      "Social banner kit for X, LinkedIn, Product Hunt & pitch deck title slides"
    ],
    marks: [
      { file: "aura-labs.webp", alt: "Aura Labs multi-colour tech ring mark" },
      { file: "block-token.webp", alt: "Block Token network node logo" },
      { file: "holochain.webp", alt: "Holochain geometric node monogram" },
      { file: "spherical.webp", alt: "Spherical 3D chrome sphere logo" },
      { file: "osom.webp", alt: "Osom looped geometric startup mark" },
      { file: "zlide-on.webp", alt: "Zlide On modern SaaS emblem" }
    ],
    faqs: [
      {
        q: "Are the SVGs clean enough to drop straight into React, Next.js or Webflow?",
        a: "Yes. Every icon and wordmark is drawn with clean anchor points, minimal paths and proper viewBox bounds — no messy rasterized embeds or bloated Illustrator garbage."
      },
      {
        q: "Do you test the logo in both dark mode and light mode?",
        a: "Yes. Every startup package includes dedicated dark-surface, light-surface and monochrome SVG/PNG exports verified at 16px favicon scale."
      },
      {
        q: "Can we get an animated logo intro for our Product Hunt / launch video?",
        a: "Yes — add the Animated Logo Intro MP4 / Lottie (+$79) directly in the brief builder on the main logo design page."
      },
      {
        q: "How fast is turnaround before a launch or pitch deadline?",
        a: "First custom concepts arrive within 24–48 hours, with full brand systems shipped in 48–72 hours. Priority 24-hour rush delivery is available."
      }
    ]
  }
];

function escHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderPage(p) {
  const url = `${ORIGIN}/logo-design/${p.slug}/`;
  const waHref = `https://wa.me/919241111191?text=${encodeURIComponent(p.waText)}`;

  const hreflangTags = p.hreflang
    ? MARKET_HREFLANGS.map((h) => `<link rel="alternate" hreflang="${h.lang}" href="${h.href}">`).join("\n")
    : `<link rel="alternate" hreflang="en" href="${url}">\n<link rel="alternate" hreflang="x-default" href="${url}">`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${url}#service`,
        name: `${p.label} Logo Design & Brand Identity`,
        serviceType: "Logo design and brand identity",
        url,
        description: p.description,
        provider: { "@id": `${ORIGIN}/#business` },
        areaServed: p.areaServed,
        availableLanguage: p.slug === "dubai-uae" ? ["English", "Arabic"] : ["English"],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: `${p.label} Logo Design Packages`,
          itemListElement: [
            { "@type": "Offer", name: "Starter Logo Pack", price: "99", priceCurrency: "USD", description: "2 custom logo concepts in 24–48h, SVG/PNG/PDF files & 100% IP transfer." },
            { "@type": "Offer", name: "Brand Identity System", price: "249", priceCurrency: "USD", description: "3–4 custom concepts, full AI/SVG/EPS/PDF suite, social kit & brand sheet in 48–72h." },
            { "@type": "Offer", name: "Complete Brand + Bilingual", price: "499", priceCurrency: "USD", description: "5 custom concepts, multi-surface print/signage templates & optional bilingual lockups." }
          ]
        }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Logo Design", item: `${ORIGIN}/logo-design/` },
          { "@type": "ListItem", position: 3, name: p.label, item: url }
        ]
      },
      {
        "@type": "FAQPage",
        mainEntity: p.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a }
        }))
      }
    ]
  };

  const marksHtml = p.marks
    .map(
      (m) =>
        `      <div class="logo-mark-tile${m.light ? " logo-mark-tile--light" : ""}"><img src="/media/logos/${m.file}?v=20261214b" alt="${escHtml(m.alt)}" width="160" height="100" loading="lazy" decoding="async"></div>`
    )
    .join("\n");

  const otherMarkets = PAGES.filter((x) => x.group === "market" && x.slug !== p.slug);
  const otherIndustries = PAGES.filter((x) => x.group === "industry" && x.slug !== p.slug);
  const crossLinks = [...otherMarkets, ...otherIndustries]
    .slice(0, 5)
    .map((x) => `      <a class="logo-hub-card" href="/logo-design/${x.slug}/"><span>${escHtml(x.tag)}</span><strong>${escHtml(x.label)}</strong></a>`)
    .join("\n");

  const faqHtml = p.faqs
    .map(
      (f, i) =>
        `      <details${i === 0 ? " open" : ""}>\n        <summary>${escHtml(f.q)}</summary>\n        <p>${escHtml(f.a)}</p>\n      </details>`
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0B0D12">
<title>${escHtml(p.title)}</title>
<meta name="description" content="${escHtml(p.description)}">
<meta name="author" content="Natwar Singh Rathore">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
${hreflangTags}
<meta property="og:site_name" content="Natwar Rathore Creative World">
<meta property="og:locale" content="${p.ogLocale}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escHtml(p.title)}">
<meta property="og:description" content="${escHtml(p.description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${ORIGIN}${p.heroImg}">
<meta property="og:image:type" content="image/webp">
<meta property="og:image:alt" content="${escHtml(p.heroAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escHtml(p.title)}">
<meta name="twitter:description" content="${escHtml(p.description)}">
<meta name="twitter:image" content="${ORIGIN}${p.heroImg}">
<meta name="twitter:image:alt" content="${escHtml(p.heroAlt)}">
<link rel="sitemap" type="application/xml" title="Sitemap" href="/sitemap.xml">
<link rel="alternate" type="application/rss+xml" title="Natwar Rathore Creative World — Journal" href="${ORIGIN}/feed.xml">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<link rel="icon" href="/favicon.svg?v=20261217b" type="image/svg+xml" sizes="any" />
<link rel="icon" href="/favicon-192.png?v=20261217b" type="image/png" sizes="192x192" />
<link rel="icon" href="/favicon.ico?v=20261217b" sizes="16x16 32x32 48x48" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=20261217b" sizes="180x180">
<link rel="manifest" href="/manifest.webmanifest?v=20261217b">
<link rel="preload" href="/assets/fonts/bricolage-grotesque-normal-700-latin.woff2?v=20261216a" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/dm-sans-normal-400-latin.woff2?v=20261216a" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/fonts/fonts.css?v=20261216a" />
<link rel="stylesheet" href="/css/blog.css?v=${CSS_VER_BLOG}">
<link rel="stylesheet" href="/css/effects.css?v=20261212a">
<link rel="stylesheet" href="/css/site-chrome.css?v=20261213a">
<link rel="stylesheet" href="/css/logo-design.css?v=${CSS_VER_LOGO}">
<script src="/js/theme-init.js?v=20261217b"></script>
<script src="/js/ga-init.js?v=20261216a" defer></script>
</head>
<body class="logo-design-page">
<a class="skip-link" href="#logo-main">Skip to content</a>
<header class="blog-header">
  <div class="wrap blog-header__wrap">
    <a class="blog-brand" href="/" aria-label="Natwar Creative World home">
      <img src="/media/nr-logo-sm.webp?v=20261216a" alt="NR logo" width="132" height="69" decoding="async">
      <span>Natwar <b>Creative World</b></span>
    </a>
    <nav class="blog-nav" aria-label="Main">
      <a href="/#work">Work</a><a href="/logo-design/" aria-current="page">Logo Design</a><a href="/blog/">Journal</a><a href="/frames/">Frames</a><a href="/tools/">Free Tools</a>
    </nav>
    <div class="blog-header__actions">
      <button type="button" class="blog-icon-btn" id="blog-theme" aria-label="Toggle colour theme">◐</button>
      <a class="btn-primary" href="/logo-design/#brief-builder">Order Logo (${escHtml(p.starterPrice)}+) ↗</a>
    </div>
  </div>
</header>

<main id="logo-main" class="wrap logo-main">
  <nav class="logo-breadcrumb" aria-label="Breadcrumb">
    <a href="/">Home</a><span>/</span><a href="/logo-design/">Logo Design</a><span>/</span><span aria-current="page">${escHtml(p.label)}</span>
  </nav>

  <section class="logo-hero">
    <div class="logo-hero-split">
      <div>
        <p class="logo-kicker">[ ${escHtml(p.kicker)} ]</p>
        <h1>${escHtml(p.h1Start)}<em>${escHtml(p.h1Em)}</em></h1>
        <p class="lede">${escHtml(p.lede)}</p>
        <div class="logo-actions">
          <a class="btn-primary" href="/logo-design/#brief-builder">Start order brief (${escHtml(p.starterPrice)}+) →</a>
          <a class="btn-primary btn--wa" href="${waHref}" target="_blank" rel="noopener noreferrer" data-wa data-wa-text="${escHtml(p.waText)}">WhatsApp Direct ↗</a>
        </div>
        <ul class="logo-hero__meta">
          <li>Starter ${escHtml(p.starterPrice)} · System ${escHtml(p.systemPrice)} · Pro ${escHtml(p.proPrice)}</li>
          <li>First concepts 24–48h</li>
          <li>100% copyright transfer</li>
        </ul>
      </div>
      <div class="logo-hero-media">
        <img src="${p.heroImg}?v=20261220f" alt="${escHtml(p.heroAlt)}" width="1400" height="788" fetchpriority="high" decoding="async">
      </div>
    </div>
  </section>

  <section class="logo-section" aria-labelledby="specs-title">
    <div class="logo-section__head">
      <p class="logo-kicker">Craft &amp; specifications</p>
      <h2 id="specs-title">${escHtml(p.bulletsHeading)}</h2>
    </div>
    <div class="logo-split">
      <div class="logo-panel">
        <h3>What sets this package apart</h3>
        <ul class="logo-checks">
${p.bullets.map((b) => `          <li>${escHtml(b)}</li>`).join("\n")}
        </ul>
      </div>
      <div class="logo-panel">
        <h3>${escHtml(p.deliverablesHeading)}</h3>
        <ul class="logo-checks">
${p.deliverables.map((d) => `          <li>${escHtml(d)}</li>`).join("\n")}
        </ul>
        <p style="margin:16px 0 0"><a href="${p.guideHref}" style="color:var(--violet);font-weight:600;text-decoration:none">${escHtml(p.guideTitle)} →</a></p>
      </div>
    </div>
  </section>

  <section class="logo-section" aria-labelledby="packages-title">
    <div class="logo-section__head">
      <p class="logo-kicker">Transparent fixed packages</p>
      <h2 id="packages-title">Fixed pricing for ${escHtml(p.label)}. Zero hidden fees.</h2>
      <p>Start with a 50% milestone deposit. Final 50% is due only after you approve your logo files before master transfer.</p>
    </div>
    <div class="logo-packages">
      <article class="logo-package">
        <p class="logo-package__label">Fast launch</p>
        <h3>Starter Logo Pack</h3>
        <p class="logo-package__price">${escHtml(p.starterPrice)} <small>2 concepts · 24–48h · 100% IP</small></p>
        <ul>
          <li>2 original custom logo concepts</li>
          <li>2 focused revision rounds</li>
          <li>Full-colour, black &amp; white versions</li>
          <li>SVG, transparent PNG &amp; print PDF</li>
        </ul>
        <a class="btn-primary" href="/logo-design/#brief-builder">Order Starter (${escHtml(p.starterPrice)}) →</a>
      </article>
      <article class="logo-package logo-package--feature">
        <p class="logo-package__label">Most popular</p>
        <h3>Brand Identity System</h3>
        <p class="logo-package__price">${escHtml(p.systemPrice)} <small>3–4 concepts · 48–72h · 100% IP</small></p>
        <ul>
          <li>3–4 original logo concepts</li>
          <li>Unlimited focused revisions</li>
          <li>Editable AI, SVG, EPS, PDF &amp; PNG suite</li>
          <li>Colour palette, typography &amp; social kit</li>
          <li>Practical 1-page brand sheet</li>
        </ul>
        <a class="btn-primary" href="/logo-design/#brief-builder">Order Brand Identity (${escHtml(p.systemPrice)}) →</a>
      </article>
      <article class="logo-package">
        <p class="logo-package__label">Full rollout${p.slug === "dubai-uae" ? " · Bilingual AR/EN" : ""}</p>
        <h3>Complete Brand + Bilingual</h3>
        <p class="logo-package__price">${escHtml(p.proPrice)} <small>5 concepts · 72h priority · 100% IP</small></p>
        <ul>
          <li>5 custom concepts + priority queue</li>
          <li>Bilingual or multi-location lockups</li>
          <li>Stationery, packaging &amp; signage specs</li>
          <li>Full brand guidelines PDF &amp; deck lockups</li>
        </ul>
        <a class="btn-primary" href="/logo-design/#brief-builder">Order Complete Pro (${escHtml(p.proPrice)}) →</a>
      </article>
    </div>
  </section>

  <section class="logo-section" aria-labelledby="marks-title">
    <div class="logo-section__head">
      <p class="logo-kicker">Portfolio sample</p>
      <h2 id="marks-title">Selected custom marks from our 48-logo archive.</h2>
    </div>
    <div class="logo-marks-grid">
${marksHtml}
    </div>
    <div class="logo-marks-foot">
      <p class="logo-note">100% custom vector artwork crafted by Natwar Singh Rathore · 140+ projects delivered.</p>
      <a class="btn-primary btn--ghost" href="/logo-design/#marks-showcase">See full logo showcase →</a>
    </div>
  </section>

  <section class="logo-section" aria-labelledby="faq-title">
    <div class="logo-section__head">
      <p class="logo-kicker">FAQ</p>
      <h2 id="faq-title">${escHtml(p.label)} logo design questions, answered.</h2>
    </div>
    <div class="logo-faq">
${faqHtml}
    </div>
  </section>

  <section class="logo-section" aria-labelledby="explore-title">
    <div class="logo-section__head">
      <p class="logo-kicker">More specialties</p>
      <h2 id="explore-title">Explore logo design by country &amp; industry.</h2>
    </div>
    <div class="logo-hub-grid">
${crossLinks}
    </div>
  </section>

  <section class="logo-cta" aria-labelledby="cta-title">
    <h2 id="cta-title">Ready to lock your ${escHtml(p.label)} logo slot?</h2>
    <p>Send your brand name and what the logo must work on. You’ll receive a fixed written quote and timeline — typically within 15 minutes during working hours.</p>
    <div class="logo-actions">
      <a class="btn-primary btn--wa" href="${waHref}" target="_blank" rel="noopener noreferrer" data-wa data-wa-text="${escHtml(p.waText)}">Message on WhatsApp ↗</a>
      <a class="btn-primary btn--ghost" href="/logo-design/#brief-builder">Configure Package Online →</a>
    </div>
  </section>
</main>

<footer class="blog-footer">
  <div class="wrap blog-footer__inner">
    <p>© <span id="blog-year">2026</span> Natwar Rathore Creative World · Studio base: Hisar, India · Working worldwide</p>
    <div><a href="/">Home</a><a href="/logo-design/">Logo Design</a><a href="/blog/">Journal</a><a href="/tools/">Creator Lab</a><a href="/privacy/">Privacy</a><a href="mailto:nsrrocks@gmail.com" data-site-email>nsrrocks@gmail.com</a></div>
  </div>
</footer>

<div class="logo-sticky-bar" aria-label="Quick order actions">
  <div class="logo-sticky-bar__meta">
    <strong>${escHtml(p.starterPrice)}+ Fixed</strong>
    <span>24–72h · 100% IP</span>
  </div>
  <div class="logo-sticky-bar__actions">
    <a class="logo-sticky-wa" href="${waHref}" target="_blank" rel="noopener noreferrer" data-wa data-wa-text="${escHtml(p.waText)}">WhatsApp</a>
    <a class="logo-sticky-order" href="/logo-design/#brief-builder">Order →</a>
  </div>
</div>

<script src="/js/site-data.js?v=20261220a" defer></script>
<script src="/js/blog-page.js?v=20261220h" defer></script>
<script src="/js/site-nav.js?v=20261220a" defer></script>
</body>
</html>
`;
}

let written = 0;
for (const page of PAGES) {
  const dir = path.join(ROOT, "logo-design", page.slug);
  fs.mkdirSync(dir, { recursive: true });
  const html = renderPage(page);
  fs.writeFileSync(path.join(dir, "index.html"), html, "utf8");
  written++;
}
console.log(`Generated ${written} static logo-design landing pages.`);
