/* International Logo Design interactive currency switcher & 30-second brief builder. */
(() => {
  const CURRENCIES = {
    USD: { code: "USD", label: "$ USD", essentials: "$225", system: "$360", bilingual: "from $540", urgentNote: "Urgent 48h (+35%)" },
    GBP: { code: "GBP", label: "£ GBP", essentials: "£175", system: "£280", bilingual: "from £420", urgentNote: "Urgent 48h (+35%)" },
    AUD: { code: "AUD", label: "$ AUD", essentials: "A$345", system: "A$550", bilingual: "from A$820", urgentNote: "Urgent 48h (+35%)" },
    AED: { code: "AED", label: "AED", essentials: "AED 830", system: "AED 1,325", bilingual: "from AED 1,980", urgentNote: "Urgent 48h (+35%)" },
    EUR: { code: "EUR", label: "€ EUR", essentials: "€210", system: "€335", bilingual: "from €495", urgentNote: "Urgent 48h (+35%)" }
  };

  const PKG_LABELS = {
    essentials: "Logo Essentials",
    system: "Brand Identity System",
    bilingual: "Bilingual / Multi-location Identity"
  };

  let activeCurr = "USD";

  function applyCurrency(code) {
    const cfg = CURRENCIES[code] || CURRENCIES.USD;
    activeCurr = cfg.code;

    document.querySelectorAll("[data-curr-btn]").forEach((btn) => {
      const pressed = btn.dataset.currBtn === activeCurr;
      btn.setAttribute("aria-pressed", pressed ? "true" : "false");
    });

    document.querySelectorAll("[data-pkg-price]").forEach((el) => {
      const tier = el.dataset.pkgPrice;
      const val = cfg[tier] || cfg.essentials;
      el.textContent = tier === "bilingual" ? val : `from ${val}`;
    });

    const briefCurr = document.getElementById("lb-currency");
    if (briefCurr && briefCurr.value !== activeCurr) briefCurr.value = activeCurr;
    updateBrief();
  }

  function buildBriefText() {
    const brand = (document.getElementById("lb-brand")?.value || "").trim();
    const country = document.getElementById("lb-country")?.value || "United Kingdom";
    const industry = (document.getElementById("lb-industry")?.value || "").trim();
    const pkgKey = document.getElementById("lb-package")?.value || "system";
    const currKey = document.getElementById("lb-currency")?.value || activeCurr;
    const timing = document.getElementById("lb-timing")?.value || "standard";
    const notes = (document.getElementById("lb-notes")?.value || "").trim();

    const cfg = CURRENCIES[currKey] || CURRENCIES.USD;
    const price = cfg[pkgKey] || cfg.system;
    const pkgName = PKG_LABELS[pkgKey] || "Brand Identity System";
    const timelineText = timing === "urgent" ? "Priority 48h final delivery" : "Standard (48h first concepts · 3–5 days final)";

    return [
      "Hi Natwar, I want to order a custom logo & brand identity package.",
      `Brand / Company: ${brand || "(to be finalized)"}`,
      `Country / Time Zone: ${country}`,
      `Industry / Niche: ${industry || "(general business)"}`,
      `Selected Package: ${pkgName} (${price})`,
      `Currency: ${cfg.code} · Payment: Wise / Card / PayPal / SWIFT`,
      `Timeline: ${timelineText}`,
      notes ? `Style & Usage Notes: ${notes}` : "Style & Usage Notes: Please recommend 2–3 strong directions."
    ].join("\n");
  }

  function updateBrief() {
    const text = buildBriefText();
    const pkgKey = document.getElementById("lb-package")?.value || "system";
    const currKey = document.getElementById("lb-currency")?.value || activeCurr;
    const cfg = CURRENCIES[currKey] || CURRENCIES.USD;

    const preview = document.getElementById("lb-preview");
    if (preview) preview.textContent = text;

    const priceEl = document.getElementById("lb-summary-price");
    if (priceEl) priceEl.textContent = `${PKG_LABELS[pkgKey] || PKG_LABELS.system} · ${cfg[pkgKey] || cfg.system} (${cfg.code})`;

    const waBtn = document.getElementById("lb-wa-btn");
    if (waBtn) {
      waBtn.href = `https://wa.me/919241111191?text=${encodeURIComponent(text)}`;
    }
    const mailBtn = document.getElementById("lb-mail-btn");
    if (mailBtn) {
      mailBtn.href = `mailto:nsrrocks@gmail.com?subject=${encodeURIComponent("International Logo Order Brief — " + (document.getElementById("lb-brand")?.value.trim() || "New Brand"))}&body=${encodeURIComponent(text)}`;
    }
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

    ["lb-brand", "lb-country", "lb-industry", "lb-package", "lb-currency", "lb-timing", "lb-notes"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", () => {
        if (id === "lb-currency") applyCurrency(el.value);
        else updateBrief();
      });
      el.addEventListener("change", () => {
        if (id === "lb-currency") applyCurrency(el.value);
        else updateBrief();
      });
    });

    const copyBtn = document.getElementById("lb-copy-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(buildBriefText());
          const orig = copyBtn.textContent;
          copyBtn.textContent = "Brief copied ✓";
          setTimeout(() => { copyBtn.textContent = orig; }, 1800);
        } catch { /* ignore clipboard denial */ }
      });
    }

    applyCurrency("USD");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
