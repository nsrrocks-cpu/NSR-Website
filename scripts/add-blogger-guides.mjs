#!/usr/bin/env node
/**
 * Adds 7 original, buyer-intent logo design guides adapted and upgraded from
 * nsr-visuals.blogspot.com into chunk-450.json, index.json, SEO shards,
 * blog/index.html, feed.xml, and sitemap-core.xml.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fnv1aShard } from "../functions/_middleware.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://natwarrathore.in";
const VER = "20261228c";

const NEW_GUIDES = [
  {
    id: "10-things-to-know-before-buying-a-company-logo",
    photoSlug: "before-buying-logo",
    title: "10 Things to Know Before Buying a Custom Logo for Your Business",
    excerpt: "Avoid recycled templates, trapped file formats and vague quotes. A practical pre-purchase checklist covering copyright, vector masters, scalability, pricing and revision rules.",
    category: "branding",
    categoryLabel: "Logo Design & Brand Identity Systems",
    short: "Branding",
    date: "2026-12-28",
    readMins: 6,
    tags: ["Logo Buying", "Brand Identity", "Checklist", "Vector Files", "Copyright"],
    audience: "founders & business owners",
    angle: "Buyer Checklist",
    topic: "buying a custom logo",
    outcome: "smart logo investment",
    metric: "10-point audit",
    format: "Checklist",
    sections: [
      {
        heading: "1. Clarify your positioning before requesting sketches",
        body: "A logo cannot rescue an unclear business message. Before commissioning concepts, write down three facts in one paragraph: who your best customer is, what problem you solve better than local competitors, and whether your brand should feel warm, clinical, luxury, bold or technical. Every font weight and colour choice flows directly from that positioning."
      },
      {
        heading: "2. Always demand editable vector source files",
        body: "A PNG or JPEG alone is a trap. The moment you need a storefront sign, vehicle wrap, embroidered polo or packaging box, your printer will reject raster files. Insist in writing that final delivery includes editable Adobe Illustrator (AI), SVG, EPS, transparent PNGs and print-ready CMYK PDFs."
      },
      {
        heading: "3. Test black-and-white and tiny favicon legibility",
        body: "Trends like neon gradients and 3D drop shadows hide weak shapes. Ask to see every concept in pure black on white, white on black, and shrunk down to 16×16 pixels. If the symbol blurs or disappears on a browser tab, invoice header or coffee-cup stamp, it is not ready."
      },
      {
        heading: "4. Verify 100% original artwork and copyright transfer",
        body: "Ultra-cheap marketplace gigs frequently recycle stock icons or Canva graphics—which legally cannot be trademarked and may already belong to another company. Confirm that every line is drawn from scratch and that full commercial copyright transfers directly to you upon final payment."
      },
      {
        heading: "5. Understand fixed quotes, milestones and revision caps",
        body: "Vague hourly billing creates frustration on both sides. Professional studios work with transparent fixed packages (for example, Starter $99, Brand Identity System $249, Complete Brand $499) on a 50/50 milestone: half upfront to start concepts, half only after you approve final master files."
      },
      {
        heading: "6. Plan for lockups, colours and real-world usage",
        body: "Your logo rarely lives in one shape. Make sure your package covers a primary horizontal lockup, stacked version, standalone icon/favicon, HEX/RGB/CMYK colour specs and clear typography pairings so every web developer, printer and social designer keeps your brand consistent."
      }
    ]
  },
  {
    id: "how-to-trademark-and-protect-your-company-logo",
    photoSlug: "trademark-logo",
    title: "How to Trademark and Protect Your Company Logo (US, UK, AU & UAE)",
    excerpt: "What business owners must check before filing a logo trademark: clearance searches, original vector ownership, standard vs. design marks, and international filing essentials.",
    category: "branding",
    categoryLabel: "Logo Design & Brand Identity Systems",
    short: "Branding",
    date: "2026-12-28",
    readMins: 7,
    tags: ["Trademark", "Copyright", "IP Rights", "USPTO", "UKIPO", "Brand Protection"],
    audience: "founders & brand owners",
    angle: "IP Protection",
    topic: "trademarking a logo",
    outcome: "protected brand mark",
    metric: "clearance checklist",
    format: "Guide",
    sections: [
      {
        heading: "Why copyright ownership comes before trademark filing",
        body: "A trademark protects your brand identity in commerce, stopping competitors from using confusingly similar names or symbols in your industry class. Before any trademark office accepts your application, you must actually own the artwork. Never file a logo built from stock icons, AI clip-art or un-licensed templates—your registration can be refused or challenged."
      },
      {
        heading: "Run a clearance search in your target market",
        body: "Check existing registered marks in the exact country and Nice Classification class where you trade: USPTO (United States), UKIPO (United Kingdom), IP Australia, CIPO (Canada), or the UAE Ministry of Economy. Search both identical spellings and phonetic look-alikes, plus visual similarity for icons."
      },
      {
        heading: "Wordmark vs. stylised design mark",
        body: "Most lawyers recommend considering whether to register the brand name (standard character wordmark) separately from the graphic logo (design mark). A black-and-white filing for a logo often gives broader protection across colour variations, whereas a colour claim locks you to specific hues."
      },
      {
        heading: "Exact files your trademark attorney will ask for",
        body: "Filing portals require crisp, clean artwork on a plain white background with no mockups, shadows or low-res compression artifacts. Keep clean vector AI/SVG/EPS masters and high-resolution monochrome PNGs stored safely alongside your written IP transfer receipt from your designer."
      },
      {
        heading: "Keep consistent proof of commercial use",
        body: "Save dated screenshots of your website header, invoices, storefront signage, packaging runs and social profiles showing the logo in active trade. Jurisdictions like the US require proof of use in commerce to maintain registration over time. (Note: this guide is general branding guidance, not formal legal advice—consult a registered trademark attorney for filing strategy.)"
      }
    ]
  },
  {
    id: "how-to-find-and-hire-a-logo-designer-checklist",
    photoSlug: "hire-logo-designer",
    title: "How to Find and Hire a Logo Designer Without Wasting Money",
    excerpt: "A practical vetting framework for founders hiring a freelance designer or studio: portfolio red flags, brief prep, questions to ask, pricing tiers and ownership contracts.",
    category: "hiring",
    categoryLabel: "Hiring & Creative Collaboration",
    short: "Hiring",
    date: "2026-12-28",
    readMins: 6,
    tags: ["Hire Logo Designer", "Design Brief", "Portfolio Review", "Small Business"],
    audience: "small business owners",
    angle: "Hiring Framework",
    topic: "hiring a logo designer",
    outcome: "right creative partner",
    metric: "vetting scorecard",
    format: "Buyer's Guide",
    sections: [
      {
        heading: "Define your scope, timeline and real surfaces first",
        body: "Before contacting anyone, note your business name, industry, target country, launch date and where the logo must live—website, favicon, storefront fascia, uniforms, packaging or bilingual signage. A crisp five-line brief attracts serious designers and produces accurate fixed quotes immediately."
      },
      {
        heading: "Inspect real marks, not just glossy 3D mockups",
        body: "Anyone can drop a weak clip-art icon onto a free embossed wall mockup. Look closely at the raw flat logo shapes: clean curves, balanced letter spacing (kerning), consistent stroke weights and versatility across light and dark backgrounds. Ask whether the designer built the mark themselves from scratch."
      },
      {
        heading: "Ask these four questions before paying a deposit",
        body: "First: Do I receive editable AI, SVG, EPS and CMYK PDF vector masters? Second: Is full commercial copyright transferred on completion? Third: How many original concepts and focused revision rounds are included in the quoted price? Fourth: How fast will first concepts arrive and how do feedback rounds run across my time zone?"
      },
      {
        heading: "Watch out for red flags in pricing and promises",
        body: "Be cautious of $10–$20 offers promising '20 concepts in 2 hours'—those rely on recycled templates or unvetted generators that risk trademark conflicts. Equally, small businesses rarely need a $15,000 agency retainer just to launch. Fixed productized packages in the $99–$499 range strike the sweet spot for senior craft without agency overhead."
      },
      {
        heading: "Lock deliverables and 50/50 milestones in writing",
        body: "Reputable studios confirm scope, currency (USD, GBP, AUD, AED or EUR), timeline and deliverables before taking a deposit. A 50% upfront / 50% on final approval schedule protects both parties and keeps delivery fast and accountable."
      }
    ]
  },
  {
    id: "corporate-logo-design-essentials-pro-vs-amateur",
    photoSlug: "logo-essentials",
    title: "Corporate Logo Design Essentials: What Separates Pro Marks From Amateur Ones",
    excerpt: "The five core principles of enduring corporate and small-business logos—simplicity, scalability, optical balance, distinctiveness and strategic typography—explained plainly.",
    category: "design",
    categoryLabel: "Graphic Design & Visual Systems",
    short: "Design",
    date: "2026-12-28",
    readMins: 6,
    tags: ["Logo Principles", "Corporate Identity", "Typography", "Vector Craft"],
    audience: "growing businesses & executives",
    angle: "Craft Standards",
    topic: "corporate logo essentials",
    outcome: "timeless brand mark",
    metric: "5-principle test",
    format: "Guide",
    sections: [
      {
        heading: "Simplicity creates instant recall",
        body: "Customers encounter your logo while scrolling fast, driving past a signboard or scanning a crowded shelf. Over-detailed illustrations blur into noise. Stripping a concept down to one unmistakable silhouette lets viewers remember it after a single glance."
      },
      {
        heading: "Scalability from a 16px favicon to a 10ft building sign",
        body: "A corporate identity works across drastically different scales. Hairline strokes vanish on embroidered shirts and mobile favicons, while clumsy proportions look heavy on wide fascia boards. Well-engineered marks include horizontal, stacked and compact icon lockups tuned for each context."
      },
      {
        heading: "Typography carries half the personality",
        body: "Font selection tells buyers whether you are established, technical, approachable or luxury before they read a word of copy. Professional designers adjust tracking, kerning and optical stroke alignment manually rather than typing a business name in a default system font."
      },
      {
        heading: "Distinctiveness beats literal clichés",
        body: "A dental clinic does not need a cartoon tooth, a law firm does not need scales of justice, and a real-estate team rarely stands out with a generic roofline. Abstract geometry, bespoke monograms and refined wordmarks age far better and stand apart from every competitor on the block."
      },
      {
        heading: "Built for both print and dark/light digital UI",
        body: "Always pair full-colour RGB/HEX digital specs with accurate CMYK/Pantone print notes and crisp monochrome fallbacks. A strong logo retains its structure and authority on a glossy investor deck, kraft box, dark-mode navbar or stitched uniform."
      }
    ]
  },
  {
    id: "how-to-choose-a-business-name-before-designing-your-logo",
    photoSlug: "choose-business-name",
    title: "How to Choose a Business Name Before Designing Your Logo",
    excerpt: "Naming a company is step zero before typography and identity design. Practical tests for memorability, length, domain availability, visual fit and global clarity.",
    category: "branding",
    categoryLabel: "Logo Design & Brand Identity Systems",
    short: "Branding",
    date: "2026-12-28",
    readMins: 5,
    tags: ["Business Naming", "Brand Strategy", "Founders", "Domain Check"],
    audience: "new founders & startups",
    angle: "Naming Playbook",
    topic: "choosing a business name",
    outcome: "memorable brand name",
    metric: "6 naming checks",
    format: "Playbook",
    sections: [
      {
        heading: "Keep it short enough to look balanced on a mark",
        body: "Names with one to three crisp words (or compact compound words) always translate better into signage, app icons, embroidered badges and packaging labels. Extremely long tag-line names force tiny font sizes that are unreadable on phones and vehicles."
      },
      {
        heading: "Run the radio and spell-out test",
        body: "Say your top three candidates out loud to someone who has never seen them spelled. If they hesitate, misspell the vowel or ask you to repeat it, you will constantly lose word-of-mouth referrals and search traffic."
      },
      {
        heading: "Check domains, handles and trademark conflicts early",
        body: "Never pay for logo concepts or print signage until you confirm clean domain availability, matching Instagram/LinkedIn handles and no conflicting trademark in your industry class and target country. Renaming after launch costs ten times more than checking upfront."
      },
      {
        heading: "Think about letterform shape and visual potential",
        body: "Designers look at how letters interact—interesting symmetry, strong initials for a standalone monogram, clean ascenders/descenders and balance between word width and icon weight. A crisp name unlocks far stronger custom wordmark and emblem options."
      },
      {
        heading: "Check international and bilingual meaning",
        body: "If you plan to serve the UK, US, Australia, Canada or Dubai/UAE, verify the name carries no awkward slang or translation issues across your markets—and check how cleanly it pairs with Arabic or French text if you need bilingual signage."
      }
    ]
  },
  {
    id: "how-to-design-a-great-startup-logo-5-rules",
    photoSlug: "startup-logo-rules",
    title: "How to Design a Startup Logo That Scales From MVP to Series A",
    excerpt: "Five practical rules for early-stage founders launching a brand identity: icon legibility, dark-mode readiness, competitor differentiation, modular lockups and investor trust.",
    category: "branding",
    categoryLabel: "Logo Design & Brand Identity Systems",
    short: "Branding",
    date: "2026-12-28",
    readMins: 5,
    tags: ["Startup Logo", "SaaS Branding", "Brand Identity", "MVP Launch"],
    audience: "startup founders",
    angle: "Founder Rules",
    topic: "startup logo design",
    outcome: "scalable startup mark",
    metric: "5-rule framework",
    format: "Guide",
    sections: [
      {
        heading: "1. Design for the smallest surface first",
        body: "Startups live inside 16px browser tabs, Slack avatars, mobile app icons, GitHub org badges and Product Hunt thumbnails. If your concept relies on thin nested lines or crowded text, it will turn into a smudge where users see it most."
      },
      {
        heading: "2. Audit your category so you do not blend in",
        body: "Put your top eight competitors' logos on a single blank slide. Notice the shared colour clichés (electric blue gradients in SaaS, generic leaf icons in sustainability, glowing brains in AI). Choosing one disciplined visual contrast makes your launch immediately recognizable."
      },
      {
        heading: "3. Build true dark-mode and light-mode variants",
        body: "Modern product interfaces switch between bright marketing landing pages and dark dashboards. Always export dedicated light, dark and single-colour monochrome SVGs so your navbar never flashes a harsh white box around a transparent mark."
      },
      {
        heading: "4. Leave room to evolve without starting over",
        body: "Keep your startup mark modular—an independent symbol plus a clean typographic wordmark—so you can launch sub-products, slide decks or enterprise tiers later without commissioning an expensive rebrand from zero."
      },
      {
        heading: "5. Pair the logo with a lightweight one-page brand sheet",
        body: "Even a lean MVP team moves faster when everyone shares exact HEX/RGB tokens, UI heading/body font pairings and clear-space rules. That consistency instantly signals credibility to early customers and seed investors."
      }
    ]
  },
  {
    id: "inside-my-logo-design-process-brief-to-vector",
    photoSlug: "logo-design-process",
    title: "Inside My Logo Design Process: From WhatsApp Brief to Final Vector Files",
    excerpt: "A transparent behind-the-scenes look at how I craft custom logos remotely in 24–72 hours—research, sketching, vector construction, real-world testing and master file handover.",
    category: "branding",
    categoryLabel: "Logo Design & Brand Identity Systems",
    short: "Branding",
    date: "2026-12-28",
    readMins: 6,
    tags: ["Design Process", "Vector Logo", "Remote Studio", "Case Walkthrough"],
    audience: "prospective logo clients",
    angle: "Behind The Craft",
    topic: "logo design process",
    outcome: "predictable delivery",
    metric: "4-step workflow",
    format: "Walkthrough",
    sections: [
      {
        heading: "Step 1 — Rapid brief and competitor scan (Day 1)",
        body: "Every project starts with a concise brief over the online builder or WhatsApp: business name, country, industry, preferred vibe and real-world uses (signage, packaging, app icon or bilingual AR/EN lockup). Before sketching, I scan local and global competitors so your direction avoids visual overlap."
      },
      {
        heading: "Step 2 — Concept exploration & clean vector build (24–48h)",
        body: "I explore multiple distinct routes—typically a typographic wordmark, a geometric monogram/emblem, and a balanced lockup—before constructing the strongest 2–5 options cleanly in Adobe Illustrator with precise Bézier curves, consistent stroke rhythm and manual optical kerning."
      },
      {
        heading: "Step 3 — Stress-testing & focused refinement",
        body: "Before showing anything, every mark gets tested in pure black-and-white, at 16px favicon scale, on dark backgrounds and on realistic surfaces like signs, uniforms or packaging. You pick your favourite direction and we iterate cleanly until every spacing and colour detail locks in."
      },
      {
        heading: "Step 4 — Master ZIP, brand sheet & 100% IP transfer (48–72h)",
        body: "Once you give final sign-off and settle the remaining 50% milestone, I deliver one organized folder: editable AI, SVG and EPS vectors, transparent PNGs, CMYK print-ready PDFs, favicon kit, light/dark lockups and a practical brand sheet—with full commercial copyright transferred directly to you."
      }
    ]
  }
];

const chunkPath = path.join(ROOT, "data/articles/bodies/chunk-450.json");
const indexPath = path.join(ROOT, "data/articles/index.json");

const chunk = JSON.parse(fs.readFileSync(chunkPath, "utf8"));
const chunkArr = Array.isArray(chunk) ? chunk : Object.values(chunk);
const existingChunkIds = new Set(chunkArr.map((x) => x && x.id));

const idx = JSON.parse(fs.readFileSync(indexPath, "utf8"));
const existingIdxIds = new Set(idx.map((x) => x && x.id));

const touchedShards = {};

for (const g of NEW_GUIDES) {
  const fullObj = {
    id: g.id,
    title: g.title,
    excerpt: g.excerpt,
    category: g.category,
    categoryLabel: g.categoryLabel,
    short: g.short,
    tags: g.tags,
    audience: g.audience,
    angle: g.angle,
    topic: g.topic,
    outcome: g.outcome,
    metric: g.metric,
    format: g.format,
    city: "Worldwide",
    date: g.date,
    readMins: g.readMins,
    sections: g.sections
  };

  if (!existingChunkIds.has(g.id)) {
    chunkArr.push(fullObj);
    existingChunkIds.add(g.id);
  } else {
    const pos = chunkArr.findIndex((x) => x && x.id === g.id);
    if (pos !== -1) chunkArr[pos] = fullObj;
  }

  const img = `/media/blog/${g.photoSlug}.webp?v=${VER}`;
  const idxObj = {
    id: g.id,
    t: g.title,
    c: g.category,
    s: g.short,
    d: g.date,
    r: g.readMins,
    x: g.excerpt,
    i: img,
    k: g.tags.slice(0, 4),
    b: 450,
    f: g.format,
    g: g.angle,
    u: g.audience
  };
  if (!existingIdxIds.has(g.id)) {
    idx.push(idxObj);
    existingIdxIds.add(g.id);
  } else {
    const pos = idx.findIndex((x) => x && x.id === g.id);
    if (pos !== -1) idx[pos] = idxObj;
  }

  const shardKey = fnv1aShard(g.id);
  const shardFile = path.join(ROOT, `data/seo-articles-${shardKey}.json`);
  const shardData = touchedShards[shardFile] || JSON.parse(fs.readFileSync(shardFile, "utf8"));
  const wordCount = g.sections.map((s) => `${s.heading} ${s.body}`.split(/\s+/).length).reduce((a, b) => a + b, 0);
  shardData[g.id] = {
    t: g.title,
    x: g.excerpt,
    i: img,
    p: img,
    iw: 1400,
    ih: 788,
    pw: 1400,
    ph: 788,
    d: g.date,
    c: g.categoryLabel,
    k: g.tags.slice(0, 5),
    w: wordCount
  };
  touchedShards[shardFile] = shardData;
}

fs.writeFileSync(chunkPath, JSON.stringify(chunkArr));
fs.writeFileSync(indexPath, JSON.stringify(idx));
for (const [f, d] of Object.entries(touchedShards)) {
  fs.writeFileSync(f, JSON.stringify(d));
}

console.log(`Added/updated ${NEW_GUIDES.length} Blogger-adapted guides in chunk-450 (${chunkArr.length} total), index.json (${idx.length} total), and ${Object.keys(touchedShards).length} SEO shards.`);
