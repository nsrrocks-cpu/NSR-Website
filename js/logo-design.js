/* International Logo Design currency switcher, live timezone overlap, interactive
   stress-test lab, case-study prefill, 30s order builder & checkout flow. */
(() => {
  const CURRENCIES = {
    USD: { code: "USD", symbol: "$", rate: 1, starter: 99, system: 249, pro: 499, sprint: 999, rush: 49, stationery: 49, motion: 79 },
    GBP: { code: "GBP", symbol: "£", rate: 0.79, starter: 79, system: 199, pro: 399, sprint: 789, rush: 39, stationery: 39, motion: 62 },
    AUD: { code: "AUD", symbol: "A$", rate: 1.5, starter: 149, system: 375, pro: 749, sprint: 1499, rush: 75, stationery: 75, motion: 119 },
    AED: { code: "AED", symbol: "AED ", rate: 3.67, starter: 365, system: 915, pro: 1830, sprint: 3669, rush: 180, stationery: 180, motion: 290 },
    EUR: { code: "EUR", symbol: "€", rate: 0.92, starter: 89, system: 229, pro: 459, sprint: 919, rush: 45, stationery: 45, motion: 72 }
  };

  const PKG_LABELS = {
    starter: "Starter Logo Pack",
    system: "Brand Identity System",
    pro: "Complete Brand + Bilingual",
    sprint: "Agency / Full Rebrand Sprint"
  };

  const LAB_MARKS = {
    viceroy: { name: "Viceroy", src: "/media/logos/viceroy.webp?v=20261214b", alt: "Viceroy winged emblem and wordmark", defaultBg: "dark", industry: "Luxury Advisory / Dubai" },
    "delaware-blu": { name: "Delaware Blu", src: "/media/logos/delaware-blu.webp?v=20261214b", alt: "Delaware Blu Salon + Spa logo", defaultBg: "light", industry: "Salon & Medspa / USA" },
    "brisbane-ot": { name: "Brisbane OT", src: "/media/logos/brisbane-ot.webp?v=20261214b", alt: "Brisbane Occupational Therapy logo", defaultBg: "light", industry: "Healthcare Clinic / Australia" },
    cenetric: { name: "Cenetric", src: "/media/logos/cenetric.webp?v=20261214b", alt: "Cenetric geometric tech wordmark", defaultBg: "dark", industry: "SaaS & Tech / Global" },
    blossom: { name: "Blossom", src: "/media/logos/blossom.webp?v=20261214b", alt: "Blossom roasted bean coffee mark", defaultBg: "light", industry: "Specialty Café & Roastery" },
    "global-alternative-funds": { name: "Global Alternative Funds", src: "/media/logos/global-alternative-funds.webp?v=20261214b", alt: "Global Alternative Funds geometric emblem", defaultBg: "dark", industry: "Finance & Funds / UK & US" }
  };

  const ORDER_ID = "NR-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  let activeCurr = "USD";

  function fmtMoney(cfg, amount) {
    const rounded = cfg.code === "AED" ? Math.round(amount) : Number(amount.toFixed(2).replace(/\.00$/, ""));
    return cfg.symbol + rounded.toLocaleString("en-US");
  }

  function getSiteConfig() {
    const site = window.NCWSite || {};
    return {
      whatsapp: (site.studio && site.studio.whatsapp) || "919241111191",
      email: (site.studio && site.studio.email) || "nsrrocks@gmail.com",
      payments: site.payments || {}
    };
  }

  function computeOrder() {
    const brand = (document.getElementById("lb-brand")?.value || "").trim();
    const email = (document.getElementById("lb-email")?.value || "").trim();
    const country = document.getElementById("lb-country")?.value || "United States (ET/CT/PT)";
    const industry = (document.getElementById("lb-industry")?.value || "").trim();
    const pkgKey = document.getElementById("lb-package")?.value || "system";
    const currKey = document.getElementById("lb-currency")?.value || activeCurr;
    const timing = document.getElementById("lb-timing")?.value || "standard";
    const paySplit = Number(document.getElementById("lb-payplan")?.value || 50);
    const addStationery = Boolean(document.getElementById("lb-addon-stationery")?.checked);
    const addMotion = Boolean(document.getElementById("lb-addon-motion")?.checked);
    const notes = (document.getElementById("lb-notes")?.value || "").trim();

    const cfg = CURRENCIES[currKey] || CURRENCIES.USD;
    const base = cfg[pkgKey] || cfg.system;
    const rushCost = timing === "urgent" ? cfg.rush : 0;
    const statCost = addStationery ? cfg.stationery : 0;
    const motionCost = addMotion ? cfg.motion : 0;
    const total = base + rushCost + statCost + motionCost;
    const dueNow = paySplit === 100 ? total : Number((total / 2).toFixed(2));

    const addons = [];
    if (timing === "urgent") addons.push(`24h Rush Express (+${fmtMoney(cfg, rushCost)})`);
    if (addStationery) addons.push(`Stationery Print Kit (+${fmtMoney(cfg, statCost)})`);
    if (addMotion) addons.push(`Animated Logo Intro (+${fmtMoney(cfg, motionCost)})`);

    return {
      orderId: ORDER_ID,
      brand,
      email,
      country,
      industry,
      pkgKey,
      pkgName: PKG_LABELS[pkgKey] || PKG_LABELS.system,
      cfg,
      timing,
      paySplit,
      total,
      dueNow,
      addons,
      notes
    };
  }

  function applyCurrency(code) {
    const cfg = CURRENCIES[code] || CURRENCIES.USD;
    activeCurr = cfg.code;

    document.querySelectorAll("[data-curr-btn]").forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.dataset.currBtn === activeCurr ? "true" : "false");
    });

    document.querySelectorAll("[data-pkg-price]").forEach((el) => {
      const tier = el.dataset.pkgPrice;
      const val = cfg[tier] || cfg.starter;
      el.textContent = fmtMoney(cfg, val);
    });

    const stickyPrice = document.getElementById("lb-sticky-price");
    if (stickyPrice) stickyPrice.textContent = `${fmtMoney(cfg, cfg.starter)}+ Fixed`;

    const briefCurr = document.getElementById("lb-currency");
    if (briefCurr && briefCurr.value !== activeCurr) briefCurr.value = activeCurr;
    updateBrief();
  }

  function initStressLab() {
    const stage = document.getElementById("logo-lab-stage");
    const img = document.getElementById("logo-lab-img");
    const favImg = document.getElementById("logo-lab-fav-img");
    const favTitle = document.getElementById("logo-lab-fav-title");
    const caption = document.getElementById("logo-lab-caption");
    if (!stage || !img) return;

    let currentMark = "cenetric";
    let currentMode = "dark";

    const render = () => {
      const m = LAB_MARKS[currentMark] || LAB_MARKS.cenetric;
      stage.dataset.mode = currentMode;
      stage.dataset.native = m.defaultBg;
      img.src = m.src;
      img.alt = m.alt;
      if (favImg) { favImg.src = m.src; favImg.alt = m.name + " favicon preview"; }
      document.querySelectorAll(".logo-lab__icon-frame img").forEach((ic) => { ic.src = m.src; });
      if (favTitle) favTitle.textContent = `${m.name} — Home`;
      if (caption) {
        const modeNotes = {
          dark: "Modern dark-mode UI navbar & app header legibility.",
          light: "Clean white stationery, invoice & print-sheet readability.",
          mono: "Single-colour print / cup stamp / embroidery durability simulation.",
          favicon: "Scaled down to browser-tab & mobile app icon sizes (16px / 32px)."
        };
        caption.textContent = `${m.name} (${m.industry}) — ${modeNotes[currentMode] || ""}`;
      }
      document.querySelectorAll("[data-lab-mark]").forEach((b) => {
        b.setAttribute("aria-pressed", b.dataset.labMark === currentMark ? "true" : "false");
      });
      document.querySelectorAll("[data-lab-mode]").forEach((b) => {
        b.setAttribute("aria-pressed", b.dataset.labMode === currentMode ? "true" : "false");
      });
    };

    document.querySelectorAll("[data-lab-mark]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentMark = btn.dataset.labMark || "cenetric";
        render();
      });
    });

    document.querySelectorAll("[data-lab-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentMode = btn.dataset.labMode || "dark";
        render();
      });
    });

    render();
  }

  function buildBriefText(order) {
    const timelineText = order.timing === "urgent"
      ? "Priority 24h Rush Express"
      : "Standard (24–48h concepts · 48–72h final)";
    return [
      `Order ID: ${order.orderId}`,
      "Hi Natwar, I want to order a custom logo & brand identity package.",
      `Brand / Company: ${order.brand || "(to be finalized)"}`,
      `Client Email: ${order.email || "(not provided)"}`,
      `Country / Time Zone: ${order.country}`,
      `Industry / Niche: ${order.industry || "(general business)"}`,
      `Package: ${order.pkgName} (${fmtMoney(order.cfg, order.cfg[order.pkgKey])})`,
      `Add-ons: ${order.addons.length ? order.addons.join(", ") : "None"}`,
      `Total: ${fmtMoney(order.cfg, order.total)} ${order.cfg.code} · Due Now (${order.paySplit}%): ${fmtMoney(order.cfg, order.dueNow)} ${order.cfg.code}`,
      `Timeline: ${timelineText}`,
      order.notes ? `Style & Usage Notes: ${order.notes}` : "Style & Usage Notes: Please recommend 2–3 strong directions."
    ].join("\n");
  }

  function updateBrief() {
    const order = computeOrder();
    const text = buildBriefText(order);
    const siteCfg = getSiteConfig();

    const orderBadge = document.getElementById("lb-order-id");
    if (orderBadge) orderBadge.textContent = `ORDER #${order.orderId}`;

    const preview = document.getElementById("lb-preview");
    if (preview) preview.textContent = text;

    const priceEl = document.getElementById("lb-summary-price");
    if (priceEl) priceEl.textContent = `${order.pkgName} · ${fmtMoney(order.cfg, order.total)} (${order.cfg.code})`;

    const dueEl = document.getElementById("lb-summary-due");
    if (dueEl) {
      const label = order.paySplit === 100 ? "Full payment upfront" : "Due now (50% milestone deposit)";
      dueEl.innerHTML = `${label}: <strong>${fmtMoney(order.cfg, order.dueNow)} ${order.cfg.code}</strong>`;
    }

    const payBtn = document.getElementById("lb-pay-btn");
    if (payBtn) {
      payBtn.textContent = `Pay ${fmtMoney(order.cfg, order.dueNow)} (${order.paySplit}%) Online →`;
    }

    const waBtn = document.getElementById("lb-wa-btn");
    if (waBtn) {
      waBtn.href = `https://wa.me/${siteCfg.whatsapp}?text=${encodeURIComponent(text)}`;
    }

    const mailBtn = document.getElementById("lb-mail-btn");
    if (mailBtn) {
      mailBtn.href = `mailto:${siteCfg.email}?subject=${encodeURIComponent(`Logo Order ${order.orderId} — ${order.brand || "New Brand"}`)}&body=${encodeURIComponent(text)}`;
    }

    const callBtn = document.getElementById("lb-call-btn");
    if (callBtn) {
      if (siteCfg.payments.bookingUrl) {
        callBtn.href = siteCfg.payments.bookingUrl;
      } else {
        const callText = `Hi Natwar, I want to book a 15-min logo discovery call for ${order.brand || "my brand"} (${order.country}). Order ref: ${order.orderId}`;
        callBtn.href = `https://wa.me/${siteCfg.whatsapp}?text=${encodeURIComponent(callText)}`;
      }
    }

    const refEl = document.getElementById("lb-checkout-ref");
    if (refEl) refEl.textContent = `#${order.orderId}`;

    const payWaRail = document.getElementById("lb-rail-wa-pay");
    if (payWaRail) {
      const payMsg = `Hi Natwar, please send my instant Card / PayPal / Wise payment link for ${order.orderId} (${order.pkgName} — Due now: ${fmtMoney(order.cfg, order.dueNow)} ${order.cfg.code}). Brand: ${order.brand || "TBD"} (${order.country}).`;
      payWaRail.href = `https://wa.me/${siteCfg.whatsapp}?text=${encodeURIComponent(payMsg)}`;
    }

    const payMailRail = document.getElementById("lb-rail-mail-pay");
    if (payMailRail) {
      payMailRail.href = `mailto:${siteCfg.email}?subject=${encodeURIComponent(`Payment Link Request — ${order.orderId}`)}&body=${encodeURIComponent(text)}`;
    }

    const rails = [
      ["lb-rail-stripe", siteCfg.payments.stripeLink],
      ["lb-rail-paypal", siteCfg.payments.paypalMe],
      ["lb-rail-razorpay", siteCfg.payments.razorpayLink]
    ];
    rails.forEach(([id, url]) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (url) {
        el.href = url;
        el.target = "_blank";
        el.rel = "noopener noreferrer";
        el.hidden = false;
      } else {
        el.hidden = true;
      }
    });
  }

  function updateClocks() {
    const istEl = document.getElementById("tz-ist-time");
    const statusEl = document.getElementById("tz-desk-status");
    const zonesEl = document.getElementById("tz-zones");
    if (!istEl || !zonesEl || typeof Intl === "undefined") return;

    try {
      const now = new Date();
      const fmt = (tz) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: true }).format(now);
      const istHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }).format(now));
      const isLive = istHour >= 9 && istHour <= 23;
      if (statusEl) {
        statusEl.textContent = isLive
          ? "Studio Desk Open · Instant Replies (<15 min)"
          : "Async Brief Desk · Concepts Queue Open 24/7";
      }
      istEl.textContent = `Hisar IST: ${fmt("Asia/Kolkata")}`;
      zonesEl.innerHTML = [
        `<span>NYC ${fmt("America/New_York")}</span>`,
        `<span>LDN ${fmt("Europe/London")}</span>`,
        `<span>DXB ${fmt("Asia/Dubai")}</span>`,
        `<span>SYD ${fmt("Australia/Sydney")}</span>`
      ].join("");
    } catch { /* ignore unsupported timeZone */ }
  }

  function init() {
    document.querySelectorAll("[data-curr-btn]").forEach((btn) => {
      btn.addEventListener("click", () => applyCurrency(btn.dataset.currBtn));
    });

    document.querySelectorAll("[data-select-pkg]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const pkgEl = document.getElementById("lb-package");
        if (pkgEl && btn.dataset.selectPkg) {
          e.preventDefault();
          pkgEl.value = btn.dataset.selectPkg;
          updateBrief();
          document.getElementById("brief-builder")?.scrollIntoView({ behavior: "smooth" });
          document.getElementById("lb-brand")?.focus({ preventScroll: true });
        }
      });
    });

    ["lb-brand", "lb-email", "lb-country", "lb-industry", "lb-package", "lb-currency", "lb-timing", "lb-payplan", "lb-addon-stationery", "lb-addon-motion", "lb-notes"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const handler = () => {
        if (id === "lb-currency") applyCurrency(el.value);
        else updateBrief();
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });

    const payBtn = document.getElementById("lb-pay-btn");
    const checkoutPanel = document.getElementById("lb-checkout-panel");
    const checkoutClose = document.getElementById("lb-checkout-close");
    if (payBtn && checkoutPanel) {
      payBtn.addEventListener("click", () => {
        updateBrief();
        checkoutPanel.hidden = false;
        checkoutPanel.scrollIntoView({ behavior: "nearest", block: "nearest" });
      });
    }
    if (checkoutClose && checkoutPanel) {
      checkoutClose.addEventListener("click", () => {
        checkoutPanel.hidden = true;
      });
    }

    const copyBtn = document.getElementById("lb-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(buildBriefText(computeOrder()));
          const orig = copyBtn.textContent;
          copyBtn.textContent = "Copied ✓";
          setTimeout(() => { copyBtn.textContent = orig; }, 1800);
        } catch { /* ignore clipboard denial */ }
      });
    }

    document.querySelectorAll("[data-case-prefill]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const indEl = document.getElementById("lb-industry");
        const notesEl = document.getElementById("lb-notes");
        const pkgEl = document.getElementById("lb-package");
        if (indEl && btn.dataset.caseIndustry) indEl.value = btn.dataset.caseIndustry;
        if (notesEl && btn.dataset.casePrefill) notesEl.value = `Inspired by the ${btn.dataset.casePrefill} direction.`;
        if (pkgEl && btn.dataset.casePkg) pkgEl.value = btn.dataset.casePkg;
        updateBrief();
        document.getElementById("brief-builder")?.scrollIntoView({ behavior: "smooth" });
        document.getElementById("lb-brand")?.focus({ preventScroll: true });
      });
    });

    updateClocks();
    setInterval(updateClocks, 60000);
    initStressLab();
    applyCurrency("USD");
    setTimeout(updateBrief, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
