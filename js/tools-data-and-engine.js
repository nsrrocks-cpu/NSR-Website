/* ==========================================================================
   Natwar Rathore Creative World — 123 Tool Data & Engine
   Every tool runs locally in the browser: canvas, SVG, DOM, regex and math.
   Registry entries use: name, category, description, keyword list, form
   fields and a real run/mount implementation.
   ========================================================================== */

const NCW_CATEGORIES = {
  ai: "AI & Smart Media",
  brand: "Brand & Creative Design",
  creator: "Creator & Video Production",
  seo: "SEO & Web Developer",
  business: "Business, GST & Finance",
  image: "Image & Graphics Utilities",
  pdf: "PDF & Document Tools",
  text: "Text, Writing & Hinglish",
  construction: "Architect & Construction"
};

/* Visual identity for the flagship tools hub — inline SVGs keep the page
   free of a 350 KB runtime icon library while preserving a crisp fallback */
const NCW_ICON_SVG = (inner) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
const NCW_CAT_ICONS = {
  ai: NCW_ICON_SVG('<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><path d="M4 17v2"/><path d="M5 18H3"/>'),
  brand: NCW_ICON_SVG('<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>'),
  creator: NCW_ICON_SVG('<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'),
  seo: NCW_ICON_SVG('<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>'),
  business: NCW_ICON_SVG('<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>'),
  image: NCW_ICON_SVG('<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>'),
  pdf: NCW_ICON_SVG('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>'),
  text: NCW_ICON_SVG('<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>'),
  construction: NCW_ICON_SVG('<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>')
};
const NCW_POPULAR = new Set([
  "ai-photo-enhancer", "ai-caption-hashtag-generator", "ai-background-remover-cutout",
  "svg-png-logo-maker", "startup-brand-name-generator", "domain-username-availability-checker",
  "color-palette-gradient-generator", "image-color-picker-wcag-contrast-checker",
  "qr-code-generator", "image-compressor", "indian-gst-calculator", "video-timecode-frame-counter-calculator",
  "social-share-link-cleaner", "embed-code-builder",
  "shoot-day-weather-planner", "public-api-finder",
  "browser-video-studio-edit-export-free", "shorts-clip-maker-long-video-to-9-16-clips",
  "editorial-diagram-generator", "ai-prose-humanizer"
]);
const TOOLS = [];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (n, d = 2) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
const int = (n) => Math.round(Number(n) || 0).toLocaleString("en-IN");
const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pad2 = (n) => String(n).padStart(2, "0");
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function seededRandom(seed) { let x = Number(seed) || 1; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
function downloadBlob(name, blob) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
function downloadText(name, text, type = "text/plain;charset=utf-8") { downloadBlob(name, new Blob([text], { type })); }
async function copyText(text, label = "Copied to clipboard") {
  try { await navigator.clipboard.writeText(String(text)); }
  catch {
    const ta = document.createElement("textarea"); ta.value = String(text); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
  }
  toast(label);
}
function toast(message) {
  const old = $(".ncw-toast"); if (old) old.remove();
  const t = document.createElement("div"); t.className = "ncw-toast"; t.setAttribute("role", "status"); t.textContent = message; document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add("show")); setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 250); }, 2200);
}
function hydrateIcons() {
  /* Category and tool icons are inline SVG strings; no runtime icon library is needed. */
}
function loadImageFile(file) { return new Promise((res, rej) => { const img = new Image(); const url = URL.createObjectURL(file); img.onload = () => { res({ img, url }); }; img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Could not read that image file.")); }; img.src = url; }); }
async function imageCanvas(file, w = 900) {
  if (file) { const { img, url } = await loadImageFile(file); const c = document.createElement("canvas"); const scale = Math.min(1, w / img.naturalWidth || 1); c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); setTimeout(() => URL.revokeObjectURL(url), 1000); return c; }
  const c = document.createElement("canvas"); c.width = w; c.height = Math.round(w * 0.625); const g = c.getContext("2d"); const grad = g.createLinearGradient(0, 0, w, c.height); grad.addColorStop(0, "#1e78ff"); grad.addColorStop(.5, "#6c3ce9"); grad.addColorStop(1, "#d41ee8"); g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "rgba(255,255,255,.92)"; g.font = `700 ${Math.round(w * .055)}px Sora, sans-serif`; g.textAlign = "center"; g.fillText("Upload an image to process it here", w / 2, c.height / 2 - 10); g.font = `500 ${Math.round(w * .032)}px Sora, sans-serif`; g.fillText("A colorful test canvas is shown until then.", w / 2, c.height / 2 + 34); return c;
}
function canvasDownload(canvas, name = "creative-world-output.png") { canvas.toBlob((b) => b && downloadBlob(name, b), "image/png"); }
function parseColor(value) {
  const s = String(value || "").trim(); if (!s) return null;
  const c = document.createElement("canvas").getContext("2d"); const prev = c.fillStyle; c.fillStyle = s;
  if (c.fillStyle === prev && !/^#|^rgb|^hsl/.test(s)) return null;
  const m = c.fillStyle.match(/^#([0-9a-f]{6})$/i); if (!m) return null; return hexToRgb("#" + m[1]);
}
function hexToRgb(hex) { const h = String(hex).replace("#", ""); const v = h.length === 3 ? h.split("").map((x) => x + x).join("") : h; return { r: parseInt(v.slice(0, 2), 16), g: parseInt(v.slice(2, 4), 16), b: parseInt(v.slice(4, 6), 16) }; }
const rgbToHex = ({ r, g, b }) => "#" + [r, g, b].map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, "0")).join("").toUpperCase();
function rgbToHsl({ r, g, b }) { r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0; const d = max - min; if (d) { if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60; else if (max === g) h = ((b - r) / d + 2) * 60; else h = ((r - g) / d + 4) * 60; } const l = (max + min) / 2; const s = d ? d / (1 - Math.abs(2 * l - 1) || 1) : 0; return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) }; }
function hslToRgb({ h, s, l }) { h = ((h % 360) + 360) % 360 / 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100; if (!s) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; } const q = l < .5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q; const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }; return { r: Math.round(f(h + 1 / 3) * 255), g: Math.round(f(h) * 255), b: Math.round(f(h - 1 / 3) * 255) }; }
function luminance({ r, g, b }) { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }
function contrastRatio(a, b) { const l1 = luminance(a), l2 = luminance(b); return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); }
function colorInfo(input) { const rgb = typeof input === "object" ? input : parseColor(input); if (!rgb) return null; const hsl = rgbToHsl(rgb); const mx = Math.max(rgb.r, rgb.g, rgb.b) / 255, mn = Math.min(rgb.r, rgb.g, rgb.b) / 255, den = 1 - Math.abs(mx + mn - 1); return { rgb, hex: rgbToHex(rgb), hsl, cmyk: { c: mx === 0 ? 0 : (mx - rgb.r / 255) / (mx || 1), m: mx === 0 ? 0 : (mx - rgb.g / 255) / (mx || 1), y: mx === 0 ? 0 : (mx - rgb.b / 255) / (mx || 1), k: 1 - mx } }; }
function swatches(colors) { return `<div class="ncw-swatches">${colors.map((x) => `<span class="ncw-swatch" style="background:${esc(x)}" title="${esc(x)}"><b>${esc(x)}</b></span>`).join("")}</div>`; }
function money(v, cur = "₹") { return `${cur}${fmt(num(v), 2)}`; }
function slugToolName(name) { return slugify(name); }
function F(key, label, type = "text", def = "", opts = {}) { return { key, label, type, def, ...opts }; }
function T(name, cat, desc, fields, run, opts = {}) { const tool = { id: slugToolName(name), name, cat, desc, keywords: opts.keywords || "", fields, run, mount: opts.mount, actions: opts.actions || [], live: opts.live !== false, app: opts.app || false }; TOOLS.push(tool); return tool; }
const FIELD = {
  text: (k, l, d = "", o = {}) => F(k, l, "text", d, o),
  textarea: (k, l, d = "", o = {}) => F(k, l, "textarea", d, o),
  number: (k, l, d = 0, o = {}) => F(k, l, "number", d, o),
  range: (k, l, d = 50, o = {}) => F(k, l, "range", d, o),
  select: (k, l, d, options, o = {}) => F(k, l, "select", d, { ...o, options }),
  color: (k, l, d = "#1e78ff") => F(k, l, "color", d),
  file: (k, l, accept = "image/*", o = {}) => F(k, l, "file", "", { ...o, accept }),
  check: (k, l, d = false) => F(k, l, "checkbox", d),
  date: (k, l, d = "", o = {}) => F(k, l, "date", d, o)
};


/* ---------- Shared helpers for the 119-tool registry ---------- */
let qrLibPromise = null;
function loadQrLibrary() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  if (qrLibPromise) return qrLibPromise;
  qrLibPromise = new Promise((resolve, reject) => {
    const fail = () => reject(new Error("The QR library could not be downloaded. Check your connection and reload the page."));
    const done = () => (window.qrcode ? resolve(window.qrcode) : fail());
    const existing = document.querySelector("script[data-qr-lib]");
    if (existing) {
      existing.addEventListener("load", done, { once: true });
      existing.addEventListener("error", fail, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "/js/vendor/qrcode.js";
    script.async = true;
    script.dataset.qrLib = "true";
    script.addEventListener("load", done, { once: true });
    script.addEventListener("error", fail, { once: true });
    document.head.appendChild(script);
  });
  return qrLibPromise;
}
async function makeQrCanvas(text, ec = "M", fg = "#0B1021", bg = "#FFFFFF", size = 768) {
  const lib = window.qrcode || await loadQrLibrary();
  const qr = lib(0, ec); qr.addData(String(text), "Byte"); qr.make();
  const count = qr.getModuleCount(), quiet = 4, c = document.createElement("canvas");
  c.width = c.height = size; const ctx = c.getContext("2d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size); ctx.fillStyle = fg;
  const cell = Math.floor(size / (count + quiet * 2)), off = Math.floor((size - cell * (count + quiet * 2)) / 2);
  const rects = [];
  for (let r = 0; r < count; r++) for (let col = 0; col < count; col++) if (qr.isDark(r, col)) { ctx.fillRect(off + (col + quiet) * cell, off + (r + quiet) * cell, cell, cell); rects.push(`<rect x="${col + quiet}" y="${r + quiet}" width="1" height="1"/>`); }
  return { canvas: c, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${count + quiet * 2} ${count + quiet * 2}"><rect width="100%" height="100%" fill="${bg}"/><g fill="${fg}">${rects.join("")}</g></svg>` };
}
function sentencesOf(text) { return String(text || "").replace(/\s+/g, " ").split(/(?<=[.!?।])\s+/).map((x) => x.trim()).filter(Boolean); }
function topWords(text, n = 6) { const freq = {}; (String(text || "").toLowerCase().match(/[\p{L}\p{N}']+/gu) || []).forEach((w) => { if (w.length > 3) freq[w] = (freq[w] || 0) + 1; }); return Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0]); }

/* ---------- Category 1: AI & Smart Media (Tools 1–12) ---------- */
T("AI Photo Enhancer", "ai", "Upscale 2x/4x with brightness, contrast, saturation and sharpening — compare with a before/after slider and export PNG.", [
  FIELD.file("image", "Photo (JPG/PNG/WebP)"), FIELD.select("scale", "Upscale", "2", [["2", "2×"], ["4", "4×"]]), FIELD.range("bright", "Brightness %", 8, { min: -40, max: 60 }), FIELD.range("contrast", "Contrast %", 18, { min: -40, max: 80 }), FIELD.range("saturate", "Saturation %", 12, { min: -60, max: 100 })
], async (v, ctx) => {
  const file = v.image?.[0] || v.image;
  const src = await imageCanvas(file, file ? 1000 : 720);
  const mult = num(v.scale, 2); const maxDim = file ? 2000 : 1440; const scale = Math.min(mult, maxDim / Math.max(src.width, src.height) || mult);
  const out = document.createElement("canvas"); out.width = Math.max(1, Math.round(src.width * scale)); out.height = Math.max(1, Math.round(src.height * scale));
  const ctx2 = out.getContext("2d", { willReadFrequently: true }); ctx2.imageSmoothingEnabled = scale > 1; ctx2.imageSmoothingQuality = "high";
  ctx2.filter = `brightness(${100 + num(v.bright, 8)}%) contrast(${100 + num(v.contrast, 18)}%) saturate(${100 + num(v.saturate, 12)}%)`;
  ctx2.drawImage(src, 0, 0, out.width, out.height); ctx2.filter = "none";
  // Fast unrolled 3x3 sharpen convolution so mobile devices stay responsive.
  const img = ctx2.getImageData(0, 0, out.width, out.height), d = img.data, copy = new Uint8ClampedArray(d);
  const w = out.width, h = out.height, w4 = w * 4, amt = 0.38, cMul = 1 + 4 * amt;
  for (let y = 1; y < h - 1; y++) {
    let row = y * w4;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x * 4;
      const r = copy[i] * cMul - amt * (copy[i - w4] + copy[i + w4] + copy[i - 4] + copy[i + 4]);
      const g = copy[i + 1] * cMul - amt * (copy[i + 1 - w4] + copy[i + 1 + w4] + copy[i - 3] + copy[i + 5]);
      const b = copy[i + 2] * cMul - amt * (copy[i + 2 - w4] + copy[i + 2 + w4] + copy[i - 2] + copy[i + 6]);
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
  ctx2.putImageData(img, 0, 0);
  if (ctx) ctx._beforeSrc = src;
  const html = `<div class="ncw-ba" data-ba><canvas class="ncw-canvas ncw-ba-before" width="${out.width}" height="${out.height}" data-ba-before></canvas><canvas class="ncw-canvas ncw-ba-after" width="${out.width}" height="${out.height}" data-source-canvas data-ba-after style="clip-path:inset(0 0 0 54%)"></canvas><div class="ncw-ba-handle" data-ba-handle style="left:54%"></div></div><label class="ncw-ba-label">Drag to compare <input type="range" min="0" max="100" value="54" data-ba-range aria-label="Before after comparison slider"></label>`;
  return { text: `Enhanced ${out.width} × ${out.height}px (${fmt(scale, 1)}×). Brightness ${v.bright}% · Contrast ${v.contrast}% · Saturation ${v.saturate}%.`, html, canvas: out, actions: [{ label: "Download enhanced PNG", run: () => canvasDownload(out, "enhanced-photo.png") }] };
}, { mount(root, ctx) {
  const paintBefore = () => {
    const wrap = $("[data-ba]", ctx.outputEl);
    if (!wrap || !ctx._beforeSrc) return;
    const before = $("[data-ba-before]", wrap);
    if (before && !before.dataset.ncwDrawn) {
      before.dataset.ncwDrawn = "1";
      before.getContext("2d").drawImage(ctx._beforeSrc, 0, 0, before.width, before.height);
    }
  };
  if (typeof MutationObserver !== "undefined" && ctx.outputEl) {
    const obs = new MutationObserver(paintBefore);
    obs.observe(ctx.outputEl, { childList: true });
    ctx.cleanup.push(() => obs.disconnect());
  }
  root.addEventListener("input", (e) => {
    if (!e.target.matches("[data-ba-range]")) return;
    const wrap = $("[data-ba]", ctx.outputEl); if (!wrap) return;
    paintBefore();
    const after = $("[data-ba-after]", wrap), handle = $("[data-ba-handle]", wrap);
    const pct = num(e.target.value, 54);
    if (after) after.style.clipPath = `inset(0 0 0 ${pct}%)`;
    if (handle) handle.style.left = pct + "%";
  });
} });

T("AI Background Remover & Cutout", "ai", "Smart corner-color cutout with tolerance and feather — export transparent, white or gradient background PNG.", [
  FIELD.file("image", "Photo with a plain background"), FIELD.range("tolerance", "Cutout tolerance", 28, { min: 0, max: 120 }), FIELD.range("feather", "Edge feather px", 4, { min: 0, max: 24 }), FIELD.select("bg", "Export background", "transparent", [["transparent", "Transparent"], ["white", "White"], ["gradient", "Brand gradient"]])
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1000);
  const out = document.createElement("canvas"); out.width = src.width; out.height = src.height; const ctx = out.getContext("2d", { willReadFrequently: true });
  if (v.bg === "white") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, out.width, out.height); }
  if (v.bg === "gradient") { const g = ctx.createLinearGradient(0, 0, out.width, out.height); g.addColorStop(0, "#1E78FF"); g.addColorStop(.55, "#6C3CE9"); g.addColorStop(1, "#D41EE8"); ctx.fillStyle = g; ctx.fillRect(0, 0, out.width, out.height); }
  const tmp = document.createElement("canvas"); tmp.width = src.width; tmp.height = src.height; tmp.getContext("2d").drawImage(src, 0, 0);
  const data = tmp.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, src.width, src.height); const d = data.data;
  const px = (x, y) => { const i = (clamp(y, 0, src.height - 1) * src.width + clamp(x, 0, src.width - 1)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const corners = [px(2, 2), px(src.width - 3, 2), px(2, src.height - 3), px(src.width - 3, src.height - 3)];
  const bg = [0, 1, 2].map((k) => Math.round(corners.reduce((a, c) => a + c[k], 0) / 4));
  const tol = num(v.tolerance, 28), feather = Math.max(1, num(v.feather, 4));
  for (let i = 0; i < d.length; i += 4) { const dist = Math.sqrt((d[i] - bg[0]) ** 2 + (d[i + 1] - bg[1]) ** 2 + (d[i + 2] - bg[2]) ** 2); const a = clamp((dist - tol) / feather, 0, 1); d[i + 3] = Math.round(d[i + 3] * a); }
  tmp.getContext("2d").putImageData(data, 0, 0); ctx.drawImage(tmp, 0, 0);
  return { text: `Cutout complete. Sampled background RGB(${bg.join(", ")}), tolerance ${tol}, feather ${feather}px, background: ${v.bg}. Works best on plain/light backgrounds.`, html: `<canvas class="ncw-canvas" width="${out.width}" height="${out.height}" data-source-canvas></canvas>`, canvas: out, actions: [{ label: "Download cutout PNG", run: () => canvasDownload(out, "background-removed.png") }] };
});

T("AI Caption & Hashtag Generator", "ai", "On-brand Instagram/YouTube captions in English, Hindi or Hinglish with niche hashtags.", [
  FIELD.text("topic", "Topic / product", "New dental implant clinic in Hisar"), FIELD.select("lang", "Language", "hinglish", [["english", "English"], ["hindi", "Hindi (Roman)"], ["hinglish", "Hinglish"]]), FIELD.select("tone", "Tone", "warm", [["warm", "Warm & helpful"], ["bold", "Bold"], ["funny", "Funny"], ["premium", "Premium"]]), FIELD.text("niche", "Niche tags (comma separated)", "dentist, implants, hisar")
], (v) => {
  const t = String(v.topic || "my new offer").trim();
  const banks = {
    english: [`${t} — explained simply, without jargon. Save this for when you need it.`, `One honest answer about ${t}. Watch till the end and tell me your question below.`, `From confusion to clarity: ${t}. DM us “PLAN” and we’ll guide you.`],
    hindi: [`${t} ko aasan bhasha mein samjho. Save karke rakho, kaam aayega.`, `${t} ke baare mein sabse bada sawal — jawab is video mein hai.`, `Confusion khatam. ${t} ke liye sahi next step ye hai.`],
    hinglish: [`Ruko — ${t} ke liye ye 30 second kaafi hain.`, `${t} ka sach jo sab nahi batate. Poora dekho, phir decide karo.`, `Save kar lo. Jab ${t} chahiye hoga, yehi kaam aayega.`]
  };
  const tags = [...new Set(String(v.niche || "").split(",").map((x) => "#" + slugify(x)).filter((x) => x.length > 2))];
  const extra = ["#reels", "#viral", "#india", "#smallbusiness"].slice(0, v.tone === "premium" ? 2 : 4);
  const all = [...new Set([...tags, ...extra])];
  return `CAPTIONS (${v.lang}, ${v.tone}):\n${(banks[v.lang] || banks.hinglish).map((c, i) => `${i + 1}. ${c}`).join("\n")}\n\nHASHTAGS:\n${all.join(" ")}\n\nPost tip: put the CTA in the first comment and reply to early comments within the first hour.`;
});

T("AI Reel Script & Storyboard Maker", "ai", "Scene-by-scene 30s/60s Reel script with hook, voiceover, B-roll cues and CTA in Hindi/English/Hinglish.", [
  FIELD.textarea("topic", "Product / topic", "Home-style thali launch at a Hisar café", { rows: 2 }), FIELD.select("dur", "Duration", "30", [["30", "30 seconds"], ["60", "60 seconds"]]), FIELD.select("lang", "Script language", "hinglish", [["english", "English"], ["hindi", "Hindi"], ["hinglish", "Hinglish"]]), FIELD.select("hook", "Hook style", "problem", [["problem", "Problem → fix"], ["result", "Result first"], ["question", "Direct question"]])
], (v) => {
  const total = num(v.dur, 30); const beats = total <= 30 ? 4 : 6; const per = Math.round(total / beats);
  const vo = {
    english: ["Stop scrolling — this solves it in seconds.", "Here is the result, before the explanation.", "Three quick steps make it simple.", "Notice the detail most people miss.", "That is the whole system — no fluff.", "Save this and try it today."],
    hindi: ["Ruk jaiye — ye hal seconds mein milega.", "Pehle result dekho, phir samjhoge.", "Teen aasan steps mein pura plan.", "Jo detail sab miss karte hain, wahi important hai.", "Bas, yahi system hai — koi extra jhanjhat nahi.", "Save kar lo aur aaj hi try karo."],
    hinglish: ["Ruko — ye wala fix seconds mein hoga.", "Pehle result dekho, process baad mein.", "Teen steps, zero confusion.", "Ye chhoti detail game change karti hai.", "Bas itna hi system hai, simple.", "Save karo, DM karo, shuru karo."]
  }[v.lang] || [];
  const shots = ["Face to camera, tight framing", "Product/place hero shot", "Close-up of hands/action", "While-you-talk B-roll cutaway", "Before → after match cut", "End card with CTA + handle"];
  const lines = [`REEL SCRIPT — ${v.topic || "Untitled"} (${total}s, ${v.lang})`, "", `Hook style: ${v.hook}`, ""];
  for (let i = 0; i < beats; i++) lines.push(`Scene ${i + 1} (${i * per}–${(i + 1) * per}s)\nVO: “${vo[i] || vo[vo.length - 1]}”\nShot: ${shots[i % shots.length]}\nOn-screen text: ${i === 0 ? "HOOK" : i === beats - 1 ? "SAVE + DM" : "key claim"}`);
  lines.push("", "Captions: burn large Hinglish captions; keep faces/text in the 9:16 safe zone.", "Audio: licensed/trending bed under VO by −14 dB.");
  return lines.join("\n\n");
});

T("AI Brand Analyzer", "ai", "Analyze pasted brand copy, a URL and colors to get voice, audience, palette and 10 content ideas.", [
  FIELD.textarea("copy", "Brand copy / website text / bio", "Aarogya Dental Studio in Hisar offers painless implants, clear pricing and evening appointments for families. Friendly dentists, Hindi explanations, WhatsApp booking.", { rows: 6 }), FIELD.text("colors", "Known brand colors (HEX, comma separated)", "#1E78FF, #6C3CE9, #D41EE8"), FIELD.text("url", "Website / handle (optional)", "https://example.com")
], (v) => {
  const text = String(v.copy || ""); const words = topWords(text, 6);
  const toneHints = [["friendly", ["friendly", "family", "care", "simple", "easy"]], ["premium", ["premium", "luxury", "exclusive", "advanced"]], ["expert", ["expert", "specialist", "advanced", "technology"]], ["value", ["affordable", "offer", "discount", "best price"]]];
  const tone = toneHints.find(([, kws]) => kws.some((k) => text.toLowerCase().includes(k)))?.[0] || "clear and helpful";
  const audience = /dental|clinic|doctor|hospital|patient/i.test(text) ? "Patients and families researching treatment calmly, often on WhatsApp first."
    : /cafe|food|restaurant|menu/i.test(text) ? "Local food lovers deciding where to eat this week."
    : /course|coach|student|exam/i.test(text) ? "Students/parents comparing outcomes and fees."
    : "Local buyers who decide quickly and trust recognizable brands.";
  const extracted = [...new Set((String(v.colors || "").match(/#[0-9a-f]{6}/gi) || []).map((x) => x.toUpperCase()))];
  const seed = extracted[0] ? parseColor(extracted[0]) : { r: 30, g: 120, b: 255 };
  const harmony = [seed, hslToRgb({ ...rgbToHsl(seed), h: rgbToHsl(seed).h + 40 }), hslToRgb({ ...rgbToHsl(seed), h: rgbToHsl(seed).h + 120 }), { r: 11, g: 16, b: 33 }, { r: 244, b: 241, g: 234 }];
  const palette = [...new Set([...extracted, ...harmony.map(rgbToHex)])].slice(0, 5);
  const topics = words.length ? words : ["your offer", "your process", "your proof"];
  const ideas = Array.from({ length: 10 }, (_, i) => [`Myth vs fact about ${topics[i % topics.length]}`, `3 mistakes with ${topics[(i + 1) % topics.length]}`, `Before/after: ${topics[(i + 2) % topics.length]}`, `Customer question answered: ${topics[i % topics.length]}`, `1-minute checklist for ${topics[(i + 1) % topics.length]}`][i % 5]);
  return `BRAND SNAPSHOT\nVoice: ${tone}\nAudience: ${audience}\nStrongest words: ${topics.join(", ") || "—"}\nSource: ${v.url || "pasted copy"}\n\nSUGGESTED PALETTE\n${palette.join("  ")}\n\n10 CONTENT IDEAS\n${ideas.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\nGap to fix first: keep one CTA everywhere (WhatsApp/call) and use the same palette on posts, reels covers and profile.`;
});

T("AI Auto-Captions & SRT/VTT Formatter", "ai", "Turn raw script lines into timed SRT or WebVTT subtitles with Hinglish-safe formatting.", [
  FIELD.textarea("script", "Script lines (one cue per line)", "Namaste, aaj hum reels ka hook fix karenge.\nPehle problem dikhao, phir result.\nEnd mein ek clear CTA do.", { rows: 6 }), FIELD.number("start", "Start offset (seconds)", 0, { min: 0, step: .5 }), FIELD.number("perLine", "Seconds per line", 2.5, { min: .5, step: .5 }), FIELD.select("format", "Subtitle format", "srt", [["srt", "SRT (.srt)"], ["vtt", "WebVTT (.vtt)"]])
], (v) => {
  const lines = String(v.script || "").split("\n").map((x) => x.trim()).filter(Boolean); const per = Math.max(.5, num(v.perLine, 2.5)); let t = Math.max(0, num(v.start, 0));
  const ts = (sec, comma) => { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return `${pad2(h)}:${pad2(m)}:${pad2(Math.floor(s))}${comma ? "," : "."}${String(Math.round((s % 1) * 1000)).padStart(3, "0")}`; };
  const comma = v.format === "srt"; const blocks = lines.map((line, i) => { const a = t, b = t + per; t = b; return `${v.format === "srt" ? i + 1 + "\n" : ""}${ts(a, comma)} --> ${ts(b, comma)}\n${line}`; });
  const out = (v.format === "vtt" ? "WEBVTT\n\n" : "") + blocks.join("\n\n");
  return { text: out, actions: [{ label: `Download .${v.format}`, run: () => downloadText(`captions.${v.format}`, out) }] };
});

T("AI Video Prompt & B-Roll Shot List Generator", "ai", "Detailed text-to-video prompt plus a shootable B-roll shot list with camera and audio cues.", [
  FIELD.text("subject", "Subject", "Dentist demonstrating implant care to a patient"), FIELD.select("ratio", "Aspect ratio", "9:16", [["9:16", "9:16 vertical"], ["16:9", "16:9 landscape"], ["1:1", "1:1 square"]]), FIELD.select("camera", "Camera style", "slow push-in", [["static tripod", "Static tripod"], ["slow push-in", "Slow push-in"], ["tracking", "Tracking"], ["handheld", "Natural handheld"]]), FIELD.select("lighting", "Lighting", "clean clinical", [["clean clinical", "Clean clinical"], ["soft daylight", "Soft daylight"], ["studio", "Studio three-point"], ["golden hour", "Golden hour"]]), FIELD.number("shots", "B-roll shots", 8, { min: 3, max: 20 })
], (v) => {
  const prompt = `Create a ${v.ratio} photorealistic video of ${v.subject}. Camera: ${v.camera}. Lighting: ${v.lighting}. Natural skin texture, smooth motion, subject centered with caption-safe margins top and bottom, no text, no watermark.`;
  const shotTypes = ["Wide establishing", "Subject close-up", "Hands/detail insert", "Over-shoulder action", "Product/place hero", "Reaction close-up", "Before-after match cut", "Signage/logo hero", "Ambient cutaway", "End-card CTA frame"];
  const lines = [`VIDEO PROMPT\n${prompt}\n\nNEGATIVE\ntext overlays, distorted hands, extra fingers, watermark, shaky camera\n\nSHOT LIST (${v.shots})`];
  const n = clamp(Math.round(num(v.shots, 8)), 3, 20);
  for (let i = 0; i < n; i++) lines.push(`${pad2(i + 1)}. ${shotTypes[i % shotTypes.length]} — ${v.camera}, ~3s, audio: ${i === 0 ? "hook VO" : "nat sound/VO"}, text: ${i === n - 1 ? "CTA" : "key claim"}`);
  return lines.join("\n");
}, { keywords: "sora text to video b-roll storyboard" });

T("AI YouTube Title, Hook & Thumbnail Text Optimizer", "ai", "Score titles and generate high-CTR variants plus disciplined 3-word thumbnail hooks.", [
  FIELD.text("title", "Current title", "Video editing tips for beginners"), FIELD.textarea("tags", "Tags (comma separated)", "video editing, reels editing, youtube tips", { rows: 2 }), FIELD.text("keyword", "Target keyword", "reels editing")
], (v) => {
  const title = String(v.title || ""); const hasKeyword = title.toLowerCase().includes(String(v.keyword || "").toLowerCase());
  const hasNumber = /\d/.test(title); const hooks = ["mistake", "secret", "stop", "fix", "beginner", "guide", "before", "watch", "tips", "truth", "dont", "don't"].filter((w) => title.toLowerCase().includes(w)).length;
  let score = 40; if (title.length >= 35 && title.length <= 70) score += 20; if (hasKeyword) score += 15; if (hasNumber) score += 10; if (hooks) score += Math.min(15, hooks * 5);
  const variants = [`${v.keyword ? capitalize(v.keyword) + ": " : ""}${title}`, `${title} | Beginner Guide`, `Stop Doing This: ${title}`, `I Tested ${title} for 30 Days`].filter(Boolean);
  const thumbHooks = ["STOP THE SCROLL", "3 MISTAKES", "FIX IN 30S", "RESULT FIRST", "NO MORE GUESSING"];
  return `Title score: ${clamp(Math.round(score), 0, 100)}/100 · Length ${title.length} chars · Keyword ${hasKeyword ? "present" : "missing"} · Number hook ${hasNumber ? "yes" : "no"}\n\nTITLE VARIANTS\n${variants.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\nTHUMBNAIL HOOKS (≤3 words)\n${thumbHooks.map((x) => `• ${x}`).join("\n")}\n\nTAGS\n${[...new Set(String(v.tags || "").split(",").map((x) => x.trim()).filter(Boolean))].join(", ")}`;
});

T("AI Voiceover Script Pacer & Teleprompter", "ai", "Calculate exact speaking duration at slow/normal/fast pace and rehearse with a smooth auto-scrolling teleprompter.", [
  FIELD.textarea("script", "Voiceover script", "Namaste. Aaj hum wohi hook fix karenge jo pehle do second mein viewer ko rok leta hai. Pehle problem dikhao, phir result, phir ek clear action.", { rows: 6 }), FIELD.select("pace", "Pace", "normal", [["slow", "~105 WPM documentary"], ["normal", "~140 WPM narration"], ["fast", "~175 WPM social"]]), FIELD.range("fontSize", "Prompter font px", 34, { min: 18, max: 72 }), FIELD.check("mirror", "Mirror text", false)
], (v) => {
  const words = (String(v.script || "").match(/[\p{L}\p{N}']+/gu) || []).length; const wpm = { slow: 105, normal: 140, fast: 175 }[v.pace] || 140; const sec = words / wpm * 60;
  const timing = sentencesOf(v.script).map((s) => { const w = (s.match(/[\p{L}\p{N}']+/gu) || []).length; return `${fmt(w / wpm * 60, 1)}s — ${s.slice(0, 70)}`; });
  return { html: `<div class="ncw-prompter ${v.mirror ? "is-mirror" : ""}" style="font-size:${clamp(num(v.fontSize, 34), 18, 72)}px" data-prompter>${esc(v.script || "Paste your script above.")}</div><div class="ncw-timer-actions"><button type="button" class="btn btn--primary btn--small" data-prompter-toggle>Play / Pause</button><button type="button" class="btn btn--tonal btn--small" data-prompter-reset>Reset</button></div>`, text: `Words: ${int(words)} · Pace: ${wpm} WPM\nEstimated duration: ${fmt(sec, 1)} seconds (${Math.floor(sec / 60)}:${pad2(Math.round(sec % 60))})\n\nSentence timing:\n${timing.join("\n")}` };
}, { mount(root, ctx) {
  let raf = null, last = 0, lastTs = 0;
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = null; };
  ctx.cleanup.push(stop);
  const wpmOf = () => ({ slow: 105, normal: 140, fast: 175 }[ctx.values().pace] || 140);
  const step = (ts) => { const box = $("[data-prompter]", ctx.outputEl); if (!box) return; const dt = Math.min(50, ts - (lastTs || ts)); lastTs = ts; last += dt * (wpmOf() / 60) * 0.9; box.scrollTop = last; if (box.scrollTop + box.clientHeight < box.scrollHeight - 2) raf = requestAnimationFrame(step); else stop(); };
  root.addEventListener("click", (e) => { const box = $("[data-prompter]", ctx.outputEl); if (!box) return; if (e.target.closest("[data-prompter-reset]")) { stop(); last = 0; box.scrollTop = 0; return; } if (e.target.closest("[data-prompter-toggle]")) { if (raf) stop(); else { lastTs = 0; raf = requestAnimationFrame(step); } } });
} });

T("AI Ad Copy & A/B Hook Generator", "ai", "Meta/Google headlines, primary text and CTAs with A/B hook variants for your offer.", [
  FIELD.text("product", "Product / service", "Dental implants with clear pricing"), FIELD.text("offer", "Offer / proof", "Free consultation this month in Hisar"), FIELD.select("platform", "Platform", "meta", [["meta", "Meta (FB/IG)"], ["google", "Google"], ["whatsapp", "WhatsApp status"]]), FIELD.select("tone", "Tone", "trust", [["trust", "Trustworthy"], ["urgent", "Direct/urgent"], ["friendly", "Friendly"]])
], (v) => {
  const p = v.product || "your service", o = v.offer || "limited offer";
  const hooks = [`${p} without the confusion.`, `Thinking about ${p}? Start here.`, `The honest first step for ${p}.`, `${o} — here is what to do next.`, `See how ${p} actually works.`];
  const primaries = [`${o}. Simple process, clear pricing, friendly guidance. Tap below to talk.`, `Not sure where to begin with ${p}? Get a clear plan first — no pressure.`, `Made for people comparing options carefully. ${o}.`];
  const ctas = ["Send WhatsApp", "Book a call", "Get details", "Claim offer"];
  return `A/B HOOKS\n${hooks.map((h, i) => `${i + 1}. ${h}`).join("\n")}\n\nPRIMARY TEXT (${v.platform}, ${v.tone})\n${primaries.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\nHEADLINES\n• ${p} in Hisar\n• ${o}\n• Clear pricing. Friendly guidance.\n\nCTA BUTTONS\n${ctas.join(" · ")}`;
});

T("AI Content Repurposer", "ai", "Turn one script/post into a LinkedIn post, X thread, carousel slides and a Reel hook.", [
  FIELD.textarea("source", "Source text (blog, script or notes)", "Most reels fail in the first two seconds because they start with a logo instead of the problem. Fix the hook, add large captions, show the result early, and end with one clear action. Then measure saves and shares, not only views.", { rows: 7 })
], (v) => {
  const sents = sentencesOf(v.source); const hook = sents[0] || "One idea, five formats.";
  const thread = sents.slice(0, 5).map((s, i) => `${i + 1}/${Math.min(5, sents.length)} ${s}`).join("\n\n");
  const slides = sents.slice(0, 6).map((s, i) => `Slide ${i + 1}: ${s.length > 110 ? s.slice(0, 110) + "…" : s}`).join("\n");
  return `REEL HOOK\n${hook}\n\nLINKEDIN POST\n${sents.join(" ")}\n\nShare this with someone who needs it.\n\nX THREAD\n${thread}\n\nCAROUSEL SLIDES\n${slides}\n\nWhatsApp forwarding line: ${hook}`;
});

T("AI Client Brief & Scope Generator", "ai", "Turn rough notes into a structured production brief with deliverables, timeline and approval steps.", [
  FIELD.text("brand", "Brand / client", "Aarogya Dental Studio"), FIELD.textarea("goal", "Goal", "More implant enquiries from Hisar families in 30 days", { rows: 2 }), FIELD.text("audience", "Audience", "Adults 35–60, Hisar and nearby towns"), FIELD.textarea("deliverables", "Deliverables (comma or line separated)", "Logo refresh, 12 reels, 20 social posts", { rows: 2 }), FIELD.date("deadline", "Deadline", ""), FIELD.text("cta", "CTA", "WhatsApp booking")
], (v) => {
  const md = `# Creative Brief — ${v.brand || "Project"}\n\n## Objective\n${v.goal || "—"}\n\n## Audience\n${v.audience || "—"}\n\n## Deliverables\n${String(v.deliverables || "").split(/\n|,/).map((x) => x.trim()).filter(Boolean).map((x) => "- " + x).join("\n")}\n\n## Deadline\n${v.deadline || "To be agreed"}\n\n## CTA\n${v.cta || "—"}\n\n## Process\n- [ ] Assets received (Drive/WeTransfer)\n- [ ] Concept/first draft shared\n- [ ] Consolidated revision round(s)\n- [ ] Final export manifest delivered`;
  const htmlDoc = `<!doctype html><meta charset="utf-8"><title>Creative Brief</title><style>body{font-family:Arial,sans-serif;max-width:760px;margin:40px auto;line-height:1.65;color:#111}pre{white-space:pre-wrap}</style><h1>Creative Brief — ${esc(v.brand || "Project")}</h1><pre>${esc(md)}</pre><script>window.print()<\/script>`;
  return { text: md, actions: [{ label: "Download brief .md", run: () => downloadText("client-brief.md", md) }, { label: "Open print / PDF view", run: () => { const w = window.open(URL.createObjectURL(new Blob([htmlDoc], { type: "text/html" })), "_blank"); if (!w) toast("Allow popups to open the print view."); } }] };
});

/* ---------- Category 2: Brand & Creative Design (Tools 13–24) ---------- */
function logoSvg(style, initials, name, color, accent) {
  const safeName = esc(name || "Brand");
  if (style === "icon") return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect x="34" y="34" width="172" height="172" rx="42" fill="${color}"/><path d="M82 170V78l52 68V78" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><circle cx="168" cy="170" r="12" fill="${accent}"/></svg>`;
  if (style === "badge") return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><circle cx="120" cy="120" r="96" fill="none" stroke="${color}" stroke-width="8"/><circle cx="120" cy="120" r="76" fill="${color}"/><text x="120" y="136" text-anchor="middle" font-family="Arial,sans-serif" font-size="52" font-weight="800" fill="#fff">${esc(initials)}</text></svg>`;
  if (style === "wordmark") return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 140"><text x="16" y="88" font-family="Arial,sans-serif" font-size="64" font-weight="800" fill="${color}">${esc(name || "Brand")}<tspan fill="${accent}">.</tspan></text></svg>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><text x="120" y="150" text-anchor="middle" font-family="Georgia,serif" font-size="110" font-weight="700" fill="${color}">${esc(initials)}</text><rect x="72" y="166" width="96" height="7" rx="3.5" fill="${accent}"/></svg>`;
}
T("SVG & PNG Logo Maker", "brand", "Generate four distinct logo directions — icon, monogram, badge and wordmark — with SVG/PNG downloads.", [
  FIELD.text("brand", "Brand name", "Natwar Creative World"), FIELD.text("industry", "Industry", "Design studio"), FIELD.color("primary", "Primary color", "#6C3CE9"), FIELD.color("accent", "Accent color", "#D41EE8")
], (v) => {
  const name = String(v.brand || "Brand").trim() || "Brand";
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "B";
  const styles = ["icon", "monogram", "badge", "wordmark"];
  const svgs = styles.map((s) => logoSvg(s, initials, name, v.primary, v.accent));
  const actions = styles.map((s, i) => ({ label: `Download ${s} SVG`, run: () => downloadText(`logo-${s}.svg`, svgs[i], "image/svg+xml;charset=utf-8") }));
  actions.push({ label: "Download icon PNG", run: async () => { const blob = new Blob([svgs[0]], { type: "image/svg+xml" }); const url = URL.createObjectURL(blob); const img = new Image(); img.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 1024; c.getContext("2d").drawImage(img, 0, 0, 1024, 1024); URL.revokeObjectURL(url); canvasDownload(c, "logo-icon.png"); }; img.src = url; } });
  return { text: `Brand: ${name} (${v.industry || "—"})\nInitials: ${initials}\nStyles generated: icon, monogram, badge, wordmark.\n\nIndustry note: ${v.industry || "your industry"} marks should stay legible as a profile photo, signboard and invoice stamp.`, html: `<div class="ncw-logo-grid">${svgs.map((s) => `<div class="ncw-logo-cell">${s}</div>`).join("")}</div>`, actions };
});

T("Startup Brand Name Generator", "brand", "Generate founder-ready brand name ideas by industry, tone and keywords — with domain/handle suggestions and a shortlist scorecard.", [
  FIELD.text("keyword", "Core keyword / niche", "creative studio"),
  FIELD.text("industry", "Industry", "Design & video"),
  FIELD.select("tone", "Tone", "modern", [["modern", "Modern / premium"], ["short", "Short / punchy"], ["desi", "Desi / Indian"], ["tech", "Tech / SaaS"], ["playful", "Playful"]]),
  FIELD.select("count", "How many ideas", "24", [["12", "12"], ["24", "24"], ["36", "36"]]),
  FIELD.text("seed", "Optional seed word (your name/city)", "Natwar")
], (v) => {
  const kw = String(v.keyword || "brand").toLowerCase().replace(/[^a-z0-9\s]/g, " ").trim();
  const words = kw.split(/\s+/).filter(Boolean);
  const root = (words[0] || "nova").slice(0, 8);
  const root2 = (words[1] || words[0] || "studio").slice(0, 8);
  const seed = String(v.seed || "").trim();
  const seedCap = seed ? seed[0].toUpperCase() + seed.slice(1).toLowerCase() : "";
  const cityBits = ["Desi", "Bharat", "Hind", "Indi", "Astra", "Nova", "Pixel", "Kite", "Bloom", "Forge", "Luma", "Orbit", "Mango", "Katha"];
  const prefixes = { modern: ["Studio", "Labs", "Works", "Co", "Collective", "House"], short: ["ly", "fy", "io", "up", "go", "hq"], desi: ["Wala", "Ghar", "Mitra", "Setu", "Mahal", "Desi"], tech: ["Stack", "Cloud", "OS", "HQ", "Labs", "AI"], playful: ["Buddy", "Pop", "Bee", "Nest", "Club", "Joy"] };
  const suffixes = prefixes[v.tone] || prefixes.modern;
  const cap = (x) => x ? x[0].toUpperCase() + x.slice(1) : x;
  const baseA = cap(root);
  const baseB = cap(root2);
  const ideas = new Set();
  const push = (x) => { const clean = String(x).replace(/\s+/g, " ").trim(); if (clean.length >= 3 && clean.length <= 28) ideas.add(clean); };
  suffixes.forEach((s) => { push(baseA + s); push(baseA + " " + s); push(baseB + s); push(s + baseA); });
  cityBits.forEach((b) => { push(b + baseA); push(baseA + b); push(b + " " + baseA); });
  if (seedCap) { push(seedCap + " " + baseA); push(seedCap + baseB); push(seedCap + " " + (suffixes[0] || "Studio")); }
  push(baseA + baseB); push(baseB + baseA); push(cap(words.join(" ")));
  const list = [...ideas].slice(0, num(v.count, 24));
  const tlds = [".com", ".in", ".co", ".studio", ".xyz"];
  const rows = list.map((name, i) => {
    const handle = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const domains = tlds.slice(0, 3).map((t) => handle.slice(0, 18) + t).join(", ");
    const score = 10 - (name.length > 14 ? 2 : 0) - (name.split(" ").length > 2 ? 1 : 0) - (/[^a-zA-Z0-9 ]/.test(name) ? 2 : 0);
    return { i: i + 1, name, handle: "@" + handle.slice(0, 20), domains, score: Math.max(5, score) + "/10" };
  });
  const text = `BRAND NAME IDEAS (${v.industry || "business"} · ${v.tone})\nKeyword: ${kw}${seedCap ? " · Seed: " + seedCap : ""}\n\n${rows.map((r) => `${String(r.i).padStart(2, "0")}. ${r.name}\n    Handle: ${r.handle}\n    Domains: ${r.domains}\n    Name score: ${r.score}`).join("\n\n")}\n\n5-SECOND FOUNDER CHECK\n- Say it once: can someone spell it after hearing it?\n- Google it: does another business already own the meaning?\n- Handle test: is the same handle free on Instagram/X/YouTube?\n- Domain test: .com or .in available? (use the Availability Checker tool)\n- Trademark: do a quick class search before printing packaging.\n\nTip: shortlist 3 names, test them with 5 real customers, then lock the one they remember.`;
  const html = `<div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>#</th><th>Name idea</th><th>Handle</th><th>Domain ideas</th><th>Score</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${r.i}</td><td><strong>${esc(r.name)}</strong></td><td><code>${esc(r.handle)}</code></td><td>${esc(r.domains)}</td><td>${esc(r.score)}</td></tr>`).join("")}</tbody></table></div>`;
  return { text, html, actions: [{ label: "Download shortlist .txt", run: () => downloadText("brand-name-shortlist.txt", text) }, { label: "Copy shortlist", run: () => copyText(text, "Shortlist copied") }] };
}, { keywords: "startup founder business name brand naming domain handle idea generator company" });

T("Domain & Username Availability Checker", "brand", "Check a brand name across domains and social platforms — live DNS signal plus availability checks for Instagram, X, YouTube, LinkedIn, GitHub and more.", [
  FIELD.text("name", "Brand / business name", "natwarrathore"),
  FIELD.text("tlds", "Domain extensions (comma separated)", ".com, .in, .co, .studio, .io"),
  FIELD.check("dns", "Run live DNS check (domain taken signal)", true)
], async (v) => {
  const raw = String(v.name || "").trim();
  const handle = raw.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 30) || "brand";
  const label = raw.toLowerCase().replace(/[^a-z0-9-]+/g, "").replace(/^-|-$/g, "") || handle;
  const tlds = String(v.tlds || ".com,.in,.co").split(",").map((x) => x.trim()).filter(Boolean).map((x) => x.startsWith(".") ? x : "." + x);
  const domains = tlds.map((tld) => label + tld);

  async function dnsCheck(domain) {
    try {
      const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`, { headers: { "accept": "application/dns-json" } });
      if (!r.ok) return { domain, status: "unknown", note: "DNS check unavailable" };
      const data = await r.json();
      if (data && Array.isArray(data.Answer) && data.Answer.length) return { domain, status: "taken", note: "DNS records found (likely taken)" };
      if (data && (data.Status === 3 || data.Status === "3")) return { domain, status: "maybe-free", note: "No DNS record (may be available)" };
      return { domain, status: "unknown", note: `DNS status ${data.Status}` };
    } catch (e) {
      return { domain, status: "unknown", note: "DNS check unavailable (offline/CORS)" };
    }
  }

  const dnsRows = v.dns ? await Promise.all(domains.slice(0, 8).map(dnsCheck)) : domains.map((domain) => ({ domain, status: "unchecked", note: "DNS check off" }));
  const dnsMap = Object.fromEntries(dnsRows.map((r) => [r.domain, r]));

  const platforms = [
    { name: "Instagram", url: `https://www.instagram.com/${handle}/`, icon: "IG" },
    { name: "X (Twitter)", url: `https://x.com/${handle}`, icon: "X" },
    { name: "YouTube", url: `https://www.youtube.com/@${handle}`, icon: "YT" },
    { name: "Facebook", url: `https://www.facebook.com/${handle}`, icon: "FB" },
    { name: "LinkedIn (company)", url: `https://www.linkedin.com/company/${handle}/`, icon: "IN" },
    { name: "TikTok", url: `https://www.tiktok.com/@${handle}`, icon: "TT" },
    { name: "GitHub", url: `https://github.com/${handle}`, icon: "GH" },
    { name: "Pinterest", url: `https://in.pinterest.com/${handle}/`, icon: "PN" },
    { name: "Reddit", url: `https://www.reddit.com/user/${handle}/`, icon: "RD" },
    { name: "Threads", url: `https://www.threads.net/@${handle}`, icon: "TH" }
  ];

  const badge = (s) => s === "taken" ? '<span style="color:#f87171;font-weight:700">Likely taken</span>' : s === "maybe-free" ? '<span style="color:#4ade80;font-weight:700">Maybe available</span>' : '<span style="color:#fbbf24;font-weight:700">Check manually</span>';

  const domainHtml = `<div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>Domain</th><th>DNS signal</th><th>Check</th></tr></thead><tbody>${dnsRows.map((r) => `<tr><td><strong>${esc(r.domain)}</strong></td><td>${badge(r.status)}<div style="font-size:12px;opacity:.75">${esc(r.note)}</div></td><td><a href="https://www.namecheap.com/domains/registration/results/?domain=${encodeURIComponent(r.domain)}" target="_blank" rel="noopener">Namecheap</a> · <a href="https://www.godaddy.com/domainsearch/find?domainToCheck=${encodeURIComponent(r.domain)}" target="_blank" rel="noopener">GoDaddy</a> · <a href="https://who.is/whois/${encodeURIComponent(r.domain)}" target="_blank" rel="noopener">WHOIS</a></td></tr>`).join("")}</tbody></table></div>`;

  const platformHtml = `<div class="ncw-table-wrap" style="margin-top:14px"><table class="ncw-table"><thead><tr><th>Platform</th><th>Handle</th><th>Open / check</th></tr></thead><tbody>${platforms.map((p) => `<tr><td><strong>${esc(p.name)}</strong></td><td><code>@${esc(handle)}</code></td><td><a href="${esc(p.url)}" target="_blank" rel="noopener">Check ${esc(p.name)}</a></td></tr>`).join("")}</tbody></table></div>`;

  const report = `DOMAIN & HANDLE AVAILABILITY CHECK\nName: ${raw}\nHandle: @${handle}\n\nDOMAINS (DNS signal is not a legal guarantee)\n${dnsRows.map((r) => `- ${r.domain}: ${r.status.toUpperCase()} — ${r.note}`).join("\n")}\n\nPLATFORM CHECK LINKS\n${platforms.map((p) => `- ${p.name}: ${p.url}`).join("\n")}\n\nNEXT STEPS\n- Register the best domain (.com or .in) first.\n- Claim the same handle on Instagram, YouTube, X and LinkedIn.\n- Do a trademark/class search before final brand lock.\n- Check Google search results for name conflicts.`;
  const html = `<p style="margin:0 0 10px"><strong>Handle:</strong> <code>@${esc(handle)}</code> &nbsp; <span style="opacity:.75">DNS signal checks domain records; platform links open the real handle page to confirm availability.</span></p>${domainHtml}${platformHtml}`;
  return { text: report, html, actions: [{ label: "Copy full report", run: () => copyText(report, "Availability report copied") }, { label: "Download report .txt", run: () => downloadText(`availability-${handle}.txt`, report) }] };
}, { keywords: "domain finder availability check username handle instagram youtube x twitter facebook linkedin tiktok github whois namecheap godaddy founder brand" });

T("Festival & Offer Poster Maker", "brand", "Diwali, Holi, Eid, Independence Day and sale posters in 1:1, Story 9:16 or A4 print sizes.", [
  FIELD.select("festival", "Festival / theme", "Diwali", [["Diwali", "Diwali"], ["Holi", "Holi"], ["Eid", "Eid"], ["Independence Day", "Independence Day"], ["Sale", "Sale / Offer"]]), FIELD.text("business", "Business name", "Natwar Creative World Café"), FIELD.text("offer", "Offer line", "Flat 20% off • This week only"), FIELD.text("phone", "Phone / WhatsApp", "+91 92411 11191"), FIELD.select("size", "Poster size", "1:1", [["1:1", "Square 1080×1080"], ["9:16", "Story 1080×1920"], ["A4", "A4 print 2480×3508"]])
], (v) => {
  const dims = { "1:1": [1080, 1080], "9:16": [1080, 1920], A4: [2480, 3508] }[v.size];
  const themes = { Diwali: ["#3B0764", "#F59E0B", "#FFF7ED"], Holi: ["#7C2AE8", "#EC4899", "#FFF1F2"], Eid: ["#064E3B", "#D4AF37", "#ECFDF5"], "Independence Day": ["#1E3A8A", "#F97316", "#FFFFFF"], Sale: ["#991B1B", "#F59E0B", "#FEF2F2"] };
  const [deep, bright, paper] = themes[v.festival] || themes.Diwali;
  const c = document.createElement("canvas"); c.width = dims[0]; c.height = dims[1]; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, deep); g.addColorStop(1, bright); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "rgba(255,255,255,.16)"; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc((i * 173) % c.width, (i * 211) % c.height, 8 + (i % 4) * 5, 0, Math.PI * 2); x.fill(); }
  x.textAlign = "center"; x.fillStyle = paper;
  x.font = `700 ${Math.round(c.width * .045)}px Sora, sans-serif`; x.fillText(String(v.business || "").toUpperCase(), c.width / 2, c.height * .16);
  x.font = `800 ${Math.round(c.width * .11)}px Fraunces, Georgia, serif`; x.fillText(v.festival === "Sale" ? "SALE" : v.festival, c.width / 2, c.height * .36);
  x.font = `700 ${Math.round(c.width * .058)}px Sora, sans-serif`; x.fillText(String(v.offer || ""), c.width / 2, c.height * .52);
  x.fillStyle = "rgba(255,255,255,.92)"; x.beginPath(); x.roundRect(c.width * .22, c.height * .66, c.width * .56, c.height * .075, 40); x.fill();
  x.fillStyle = deep; x.font = `800 ${Math.round(c.width * .042)}px Sora, sans-serif`; x.fillText(String(v.phone || ""), c.width / 2, c.height * .715);
  x.fillStyle = paper; x.font = `500 ${Math.round(c.width * .032)}px Sora, sans-serif`; x.fillText("Limited period • Visit us today", c.width / 2, c.height * .86);
  return { text: `${v.festival} poster · ${v.size} (${dims[0]}×${dims[1]}px)\nBusiness: ${v.business}\nOffer: ${v.offer}\nContact: ${v.phone}`, html: `<canvas class="ncw-canvas" width="${dims[0]}" height="${dims[1]}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download poster PNG", run: () => canvasDownload(c, `${slugify(v.festival)}-poster.png`) }] };
});

T("Favicon & App Icon Generator", "brand", "Multi-size PNG favicons and a real .ico from text, emoji or an uploaded logo, plus HTML link tags.", [
  FIELD.file("image", "Logo image (optional)"), FIELD.text("text", "Letter / emoji", "NR"), FIELD.color("bg", "Background", "#6C3CE9"), FIELD.color("fg", "Foreground", "#FFFFFF"), FIELD.select("size", "Download size", "512", [["16", "16 × 16"], ["32", "32 × 32"], ["48", "48 × 48"], ["180", "180 × 180 Apple touch"], ["512", "512 × 512"]])
], async (v) => {
  const size = clamp(Math.round(num(v.size, 512)), 16, 512); const canvas = document.createElement("canvas"); canvas.width = canvas.height = size; const ctx = canvas.getContext("2d");
  ctx.fillStyle = v.bg; ctx.fillRect(0, 0, size, size);
  if (v.image instanceof File) { const { img, url } = await loadImageFile(v.image); const s = Math.min(size / img.naturalWidth, size / img.naturalHeight) * .88; ctx.drawImage(img, (size - img.naturalWidth * s) / 2, (size - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s); setTimeout(() => URL.revokeObjectURL(url), 800); }
  else { ctx.fillStyle = v.fg; ctx.font = `700 ${Math.round(size * (String(v.text || "N").length > 1 ? .42 : .56))}px Sora, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(v.text || "N").slice(0, 2), size / 2, size / 2 + size * .02); }
  const links = [16, 32, 48, 180, 512].map((s) => `<link rel="icon" type="image/png" sizes="${s}x${s}" href="/favicon-${s}.png">`).join("\n") + `\n<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180.png">`;
  return { text: links, html: `<canvas class="ncw-canvas ncw-canvas--small" width="${size}" height="${size}" data-source-canvas></canvas>`, canvas, actions: [
    { label: "Download PNG", run: () => canvasDownload(canvas, `favicon-${size}.png`) },
    { label: "Download .ico", run: async () => { const blob = await new Promise((r) => canvas.toBlob(r, "image/png")); const buf = new Uint8Array(await blob.arrayBuffer()); const header = new DataView(new ArrayBuffer(6)); header.setUint16(0, 0, true); header.setUint16(2, 1, true); header.setUint16(4, 1, true); const entry = new DataView(new ArrayBuffer(16)); entry.setUint8(0, size >= 256 ? 0 : size); entry.setUint8(1, size >= 256 ? 0 : size); entry.setUint16(2, 1, true); entry.setUint16(4, 32, true); entry.setUint32(8, buf.length, true); entry.setUint32(12, 22, true); downloadBlob("favicon.ico", new Blob([header.buffer, entry.buffer, buf], { type: "image/x-icon" })); } }
  ] };
});

T("Color Palette & Gradient Generator", "brand", "Harmonies (complementary, analogous, triadic) and brand gradients with HEX/RGB export.", [
  FIELD.color("base", "Base color", "#1E78FF"), FIELD.select("harmony", "Harmony", "analogous", [["analogous", "Analogous"], ["complementary", "Complementary"], ["triadic", "Triadic"], ["brand", "Brand gradient stops"]]), FIELD.check("dark", "Include dark neutral", true)
], (v) => {
  const base = parseColor(v.base); const hsl = rgbToHsl(base); const shift = (deg, sat = hsl.s, li = hsl.l) => rgbToHex(hslToRgb({ h: hsl.h + deg, s: clamp(sat, 0, 100), l: clamp(li, 0, 100) }));
  let colors = [];
  if (v.harmony === "complementary") colors = [rgbToHex(base), shift(180), shift(0, hsl.s, Math.min(92, hsl.l + 28)), "#0B1021", "#F6F8FF"];
  else if (v.harmony === "triadic") colors = [rgbToHex(base), shift(120), shift(240), "#0B1021", "#F6F8FF"];
  else if (v.harmony === "brand") colors = ["#1E78FF", "#6C3CE9", "#D41EE8", "#0B1021", "#F6F8FF"];
  else colors = [shift(-30), rgbToHex(base), shift(30), shift(60), "#0B1021", "#F6F8FF"];
  if (!v.dark) colors = colors.slice(0, 4);
  const gradient = `linear-gradient(135deg, ${colors[0]} 0%, ${colors[1]} 50%, ${colors[2] || colors[1]} 100%)`;
  return { html: `${swatches(colors)}<div class="ncw-gradient-preview" style="background:${gradient}"></div>`, text: `Palette:\n${colors.join("\n")}\n\nCSS gradient:\nbackground: ${gradient};` };
});

T("Image Color Picker & WCAG Contrast Checker", "brand", "Upload an image, click any pixel to sample it, and test foreground/background contrast.", [
  FIELD.file("image", "Image"), FIELD.color("fg", "Text color", "#0B1021"), FIELD.color("bg", "Background color", "#F6F8FF"), FIELD.number("size", "Text size px", 18, { min: 8, max: 120 }), FIELD.check("bold", "Bold text", false)
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1000); const fg = parseColor(v.fg), bg = parseColor(v.bg); const ratio = contrastRatio(fg, bg); const large = num(v.size) >= 24 || (v.bold && num(v.size) >= 18.66);
  return { text: `Clicked-pixel readout appears after you click the image.\n\nForeground ${rgbToHex(fg)} on ${rgbToHex(bg)}: ${fmt(ratio)}:1\nWCAG AA (${large ? "large" : "normal"} text): ${ratio >= (large ? 3 : 4.5) ? "PASS" : "FAIL"} · AAA: ${ratio >= (large ? 4.5 : 7) ? "PASS" : "FAIL"}`, html: `<canvas class="ncw-canvas ncw-picker-canvas" width="${src.width}" height="${src.height}" data-source-canvas data-picker></canvas><div class="ncw-picker-readout" data-picker-readout>Click the image to sample a color.</div>`, canvas: src };
}, { mount(root, ctx) {
  root.addEventListener("click", (e) => {
    const cvs = e.target.closest?.("[data-picker]"); if (!cvs) return;
    const rect = cvs.getBoundingClientRect(); const x = Math.floor((e.clientX - rect.left) / rect.width * cvs.width), y = Math.floor((e.clientY - rect.top) / rect.height * cvs.height);
    const ctx2 = cvs.getContext("2d", { willReadFrequently: true }); let data; try { data = ctx2.getImageData(clamp(x, 0, cvs.width - 1), clamp(y, 0, cvs.height - 1), 1, 1).data; } catch { return; }
    const hex = rgbToHex({ r: data[0], g: data[1], b: data[2] }); const out = $("[data-picker-readout]", ctx.outputEl); if (out) out.innerHTML = `<span class="ncw-swatch-inline" style="background:${hex}"></span> Pixel at (${x}, ${y}): <strong>${hex}</strong> · rgb(${data[0]}, ${data[1]}, ${data[2]})`;
  });
} });

T("Brand Name & Tagline Generator", "brand", "Hindi/English/Hinglish name and slogan ideas across 12+ industries from your keywords.", [
  FIELD.text("keywords", "Keywords", "fresh, homemade, healthy"), FIELD.select("industry", "Industry", "food", [["food", "Food / café"], ["clinic", "Clinic / healthcare"], ["realestate", "Real estate"], ["education", "Education"], ["beauty", "Beauty / salon"], ["fitness", "Fitness"], ["retail", "Retail / e-commerce"], ["tech", "Tech / SaaS"]]), FIELD.select("lang", "Language style", "hinglish", [["english", "English"], ["hindi", "Hindi (Roman)"], ["hinglish", "Hinglish"]])
], (v) => {
  const kws = String(v.keywords || "fresh").split(",").map((x) => x.trim()).filter(Boolean); const seed = hashSeed(kws.join(" ") + v.industry);
  const rand = seededRandom(seed);
  const stems = { food: ["rasoi", "thali", "zaika", "kitchen"], clinic: ["care", "heal", "sehat", "aarogya"], realestate: ["nest", "plots", "homes", "landmark"], education: ["pathshala", "gurukul", "learn", "achieve"], beauty: ["glow", "studio", "radiance", "care"], fitness: ["fit", "power", "strong", "vital"], retail: ["bazaar", "store", "mart", "collection"], tech: ["labs", "sync", "pixel", "stack"] }[v.industry] || ["studio", "works", "labs"];
  const names = new Set(); let guard = 0;
  while (names.size < 12 && guard++ < 200) { const a = kws[Math.floor(rand() * kws.length)] || "brand"; const b = stems[Math.floor(rand() * stems.length)]; names.add((a + " " + b).replace(/\s+/g, " ").trim()); }
  const slogans = { english: ["Made simple. Made for you.", "Quality you can feel every day.", "Start here. Grow faster."], hindi: ["Saaf, saral aur bharosemand.", "Aapke liye, aapki bhasha mein.", "Chhota step, bada result."], hinglish: ["Simple hai, kaam karta hai.", "Tension-free service, full bharosa.", "Aaj shuru karo, kal result dekho."] }[v.lang] || [];
  return `NAMES (${v.industry})\n${[...names].map((n, i) => `${i + 1}. ${capitalizeWords(n)}`).join("\n")}\n\nTAGLINES\n${slogans.map((s) => `• ${s}`).join("\n")}\n\nCheck before choosing: domain/handle availability, trademark search, and a 5-second pronunciation test.`;
});

T("Business Card Layout Generator", "brand", "Print-ready visiting card preview (front/back) at 300 DPI with your details and brand color.", [
  FIELD.text("name", "Person name", "Natwar Rathore"), FIELD.text("title", "Title", "Creative Director"), FIELD.text("business", "Business", "Natwar Creative World"), FIELD.text("phone", "Phone", "+91 92411 11191"), FIELD.text("email", "Email", "nsrrocks@gmail.com"), FIELD.color("color", "Brand color", "#6C3CE9"), FIELD.select("side", "Side", "front", [["front", "Front"], ["back", "Back"]])
], (v) => {
  const c = document.createElement("canvas"); c.width = 1050; c.height = 600; const x = c.getContext("2d");
  x.fillStyle = v.side === "back" ? v.color : "#FFFFFF"; x.fillRect(0, 0, c.width, c.height);
  if (v.side === "back") { x.fillStyle = "#fff"; x.textAlign = "center"; x.font = "800 120px Fraunces, Georgia, serif"; x.fillText(String(v.business || "Brand").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), c.width / 2, 270); x.font = "600 40px Sora"; x.fillText(v.business || "", c.width / 2, 360); x.font = "400 30px Sora"; x.fillText(v.phone || "", c.width / 2, 430); }
  else { x.fillStyle = v.color; x.fillRect(0, 0, 26, c.height); x.textAlign = "left"; x.fillStyle = "#0B1021"; x.font = "800 58px Sora"; x.fillText(v.name || "", 78, 170); x.font = "600 34px Sora"; x.fillStyle = v.color; x.fillText(v.title || "", 78, 225); x.fillStyle = "#475569"; x.font = "400 32px Sora"; x.fillText(v.business || "", 78, 300); x.fillText(v.phone || "", 78, 410); x.fillText(v.email || "", 78, 465); x.textAlign = "right"; x.font = "800 44px Fraunces, Georgia, serif"; x.fillStyle = v.color; x.fillText(String(v.business || "B").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), c.width - 70, 140); }
  x.strokeStyle = "rgba(0,0,0,.12)"; x.strokeRect(1, 1, c.width - 2, c.height - 2);
  return { text: `Card: 3.5 × 2 in at 300 DPI (1050 × 600px) · ${v.side}\nPrint tip: add 3mm bleed each side (1118 × 669px with bleed) and export CMYK PDF from your design file.`, html: `<canvas class="ncw-canvas" width="1050" height="600" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download card PNG", run: () => canvasDownload(c, `business-card-${v.side}.png`) }] };
});

T("Social Media Banner & Cover Resizer", "brand", "Exact YouTube, LinkedIn, X and Facebook cover canvases with a safe-zone layout.", [
  FIELD.file("image", "Cover photo (optional)"), FIELD.select("platform", "Platform", "youtube", [["youtube", "YouTube banner 2560×1440"], ["linkedin", "LinkedIn cover 1584×396"], ["x", "X header 1500×500"], ["facebook", "Facebook cover 851×315"]]), FIELD.text("headline", "Headline", "Design • Video • AI"), FIELD.text("subhead", "Subhead", "Hisar → Worldwide")
], async (v) => {
  const dims = { youtube: [2560, 1440], linkedin: [1584, 396], x: [1500, 500], facebook: [851, 315] }[v.platform];
  const c = document.createElement("canvas"); c.width = dims[0]; c.height = dims[1]; const x = c.getContext("2d");
  if (v.image instanceof File) { const src = await imageCanvas(v.image, 1600); const s = Math.max(c.width / src.width, c.height / src.height); x.drawImage(src, (c.width - src.width * s) / 2, (c.height - src.height * s) / 2, src.width * s, src.height * s); }
  else { const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, "#1E78FF"); g.addColorStop(.55, "#6C3CE9"); g.addColorStop(1, "#D41EE8"); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); }
  x.fillStyle = "rgba(7,10,20,.45)"; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = "rgba(255,255,255,.65)"; x.setLineDash([16, 12]); x.strokeRect(c.width * .22, c.height * .18, c.width * .56, c.height * .64); x.setLineDash([]);
  x.fillStyle = "#fff"; x.textAlign = "center"; x.font = `800 ${Math.round(c.height * .16)}px Sora, sans-serif`; x.fillText(v.headline || "", c.width / 2, c.height * .5); x.font = `500 ${Math.round(c.height * .09)}px Sora`; x.fillText(v.subhead || "", c.width / 2, c.height * .62);
  return { text: `${v.platform} cover: ${dims[0]} × ${dims[1]}px. Dashed box = safe area across devices.`, html: `<canvas class="ncw-canvas" width="${dims[0]}" height="${dims[1]}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download cover PNG", run: () => canvasDownload(c, `${v.platform}-cover.png`) }] };
});

T("Typography Pairing & Font Scale Calculator", "brand", "Font pairings plus a modular type scale with preview and CSS variables.", [
  FIELD.select("pair", "Font pairing", "editorial", [["editorial", "Fraunces + Sora"], ["modern", "Sora + Sora"], ["classic", "Georgia + Arial"], ["mono", "Courier New + Arial"]]), FIELD.number("base", "Base size px", 17, { min: 10, max: 28 }), FIELD.select("ratio", "Modular ratio", "1.25", [["1.125", "1.125 major second"], ["1.25", "1.25 major third"], ["1.333", "1.333 perfect fourth"], ["1.5", "1.5 perfect fifth"]]), FIELD.text("headline", "Headline sample", "Design that pays attention")
], (v) => {
  const stacks = { editorial: ["Fraunces, Georgia, serif", "Sora, system-ui, sans-serif"], modern: ["Sora, system-ui, sans-serif", "Sora, system-ui, sans-serif"], classic: ["Georgia, 'Times New Roman', serif", "Arial, Helvetica, sans-serif"], mono: ["'Courier New', monospace", "Arial, Helvetica, sans-serif"] }; const [h, b] = stacks[v.pair] || stacks.editorial;
  const base = num(v.base, 17), ratio = num(v.ratio, 1.25); const scale = [-1, 0, 1, 2, 3, 4].map((i) => ({ i, px: base * Math.pow(ratio, i) }));
  const css = `:root{--font-display:${h};--font-body:${b};}\n${scale.map((s) => `--text-${s.i < 0 ? "small" : s.i === 0 ? "base" : "h" + s.i}:${fmt(s.px)}px;`).join("\n")}`;
  return { text: css, html: `<div class="ncw-type-preview"><h3 style="font-family:${h};font-size:${clamp(base * ratio * ratio, 24, 64)}px">${esc(v.headline || "")}</h3><p style="font-family:${b}">Body text at ${fmt(base)}px. Scale: ${scale.map((s) => fmt(s.px) + "px").join(" · ")}</p></div>` };
});

T("Glassmorphism & CSS Box-Shadow Generator", "brand", "One workspace for frosted glass and layered elevation shadows with copy-ready CSS.", [
  FIELD.select("mode", "Generator mode", "glass", [["glass", "Glassmorphism"], ["shadow", "Layered box-shadow"]]), FIELD.color("tint", "Tint / shadow color", "#6C3CE9"), FIELD.range("opacity", "%", 20, { min: 0, max: 85 }), FIELD.range("blur", "Blur / spread px", 22, { min: 0, max: 120 }), FIELD.range("radius", "Radius px", 24, { min: 0, max: 48 }), FIELD.number("layers", "Shadow layers", 5, { min: 1, max: 10 })
], (v) => {
  const rgb = parseColor(v.tint);
  if (v.mode === "shadow") { const parts = []; const layers = clamp(Math.round(num(v.layers, 5)), 1, 10); for (let i = 1; i <= layers; i++) { const f = i / layers; parts.push(`0 ${fmt(num(v.blur) * f * .7, 1)}px ${fmt(num(v.blur) * f * 1.6, 1)}px rgba(${rgb.r},${rgb.g},${rgb.b},${fmt(num(v.opacity, 20) / 100 * (1.2 - f * .6))})`); } const css = `.elevated {\n  border-radius: ${v.radius}px;\n  box-shadow: ${parts.join(",\n    ")};\n}`; return { text: css, html: `<div class="ncw-shadow-stage"><div class="ncw-shadow-box" style="box-shadow:${parts.join(",")};border-radius:${v.radius}px">Elevation preview</div></div>` }; }
  const css = `.glass {\n  background: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${fmt(num(v.opacity) / 100)});\n  backdrop-filter: blur(${v.blur}px) saturate(160%);\n  border: 1px solid rgba(255,255,255,.35);\n  border-radius: ${v.radius}px;\n}`;
  return { text: css, html: `<div class="ncw-glass-stage"><div class="ncw-glass-card" style="background:rgba(${rgb.r},${rgb.g},${rgb.b},${num(v.opacity) / 100});backdrop-filter:blur(${v.blur}px);border-radius:${v.radius}px"><strong>Glass preview</strong><span>Live frosted surface</span></div></div>` };
});

T("SVG Wave, Blob & Pattern Generator", "brand", "Wave dividers, organic blobs and seamless dot patterns as downloadable SVG.", [
  FIELD.select("type", "Shape", "wave", [["wave", "Wave divider"], ["blob", "Organic blob"], ["pattern", "Dot pattern tile"]]), FIELD.number("seed", "Seed", 7, { min: 1, max: 9999 }), FIELD.color("fill", "Fill color", "#6C3CE9"), FIELD.number("amp", "Wave amplitude / pattern gap", 36, { min: 6, max: 90 })
], (v) => {
  const rand = seededRandom(num(v.seed, 7));
  if (v.type === "pattern") { const gap = clamp(Math.round(num(v.amp, 36)), 12, 90); const dots = []; for (let y = gap / 2; y < 240; y += gap) for (let x = gap / 2; x < 480; x += gap) dots.push(`<circle cx="${x}" cy="${y}" r="${Math.max(2, gap * .14)}"/>`); const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240" viewBox="0 0 480 240"><g fill="${v.fill}">${dots.join("")}</g></svg>`; return { text: svg, html: svg, actions: [{ label: "Download pattern SVG", run: () => downloadText("pattern.svg", svg, "image/svg+xml;charset=utf-8") }] }; }
  if (v.type === "wave") { const w = 1200, h = 220, amp = clamp(num(v.amp, 36), 6, 80); let d = `M0 ${h * .55}`; for (let x = 0; x <= w; x += 100) d += ` L${x} ${fmt(h * .55 + Math.sin(x / 150 + num(v.seed, 7)) * amp * (.55 + rand() * .45), 1)}`; d += ` L${w} ${h} L0 ${h} Z`; const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="${v.fill}"/></svg>`; return { text: svg, html: svg, actions: [{ label: "Download wave SVG", run: () => downloadText("wave-divider.svg", svg, "image/svg+xml;charset=utf-8") }] }; }
  const pts = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; const r = 150 + (rand() - .5) * 70; return [300 + Math.cos(a) * r, 210 + Math.sin(a) * r * .72]; });
  const d = pts.map((p, i) => `${i ? "C" : "M"}${i ? fmt(p[0], 1) + " " + fmt(p[1], 1) + " " : ""}${fmt(p[0], 1)} ${fmt(p[1], 1)}`).join(" ") + " Z";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420"><path d="${d}" fill="${v.fill}"/></svg>`;
  return { text: svg, html: svg, actions: [{ label: "Download blob SVG", run: () => downloadText("blob.svg", svg, "image/svg+xml;charset=utf-8") }] };
});

T("Mockup Frame & Device Previewer", "brand", "Screenshot inside phone, browser or card frames on branded backdrops, exported as PNG.", [
  FIELD.file("image", "Screenshot / image"), FIELD.select("frame", "Frame", "phone", [["phone", "Phone"], ["browser", "Browser window"], ["card", "Floating card"]]), FIELD.select("backdrop", "Backdrop", "brand", [["brand", "Brand gradient"], ["dark", "Dark studio"], ["light", "Light studio"]])
], async (v) => {
  const W = 1200, H = 900, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H; const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, W, H);
  if (v.backdrop === "dark") { grad.addColorStop(0, "#070A14"); grad.addColorStop(1, "#1B2440"); } else if (v.backdrop === "light") { grad.addColorStop(0, "#F6F8FF"); grad.addColorStop(1, "#E2E8F8"); } else { grad.addColorStop(0, "#1E78FF"); grad.addColorStop(.55, "#6C3CE9"); grad.addColorStop(1, "#D41EE8"); }
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,255,255,.14)"; for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.arc((i * 173) % W, (i * 211) % H, 26 + (i % 5) * 10, 0, Math.PI * 2); ctx.fill(); }
  const src = await imageCanvas(v.image?.[0] || v.image, 900); let x = 330, y = 90, w = 540, h = 720, r = 48;
  if (v.frame === "browser") { x = 140; y = 170; w = 920; h = 560; r = 24; } else if (v.frame === "card") { x = 220; y = 150; w = 760; h = 600; r = 32; }
  ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24; ctx.fillStyle = "#0B1021"; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.restore();
  ctx.fillStyle = "#FFFFFF"; ctx.beginPath(); ctx.roundRect(x + 14, y + 14, w - 28, h - 28, Math.max(8, r - 12)); ctx.clip();
  const scale = Math.max((w - 28) / src.width, (h - 28) / src.height); const dw = src.width * scale, dh = src.height * scale;
  ctx.drawImage(src, x + 14 + (w - 28 - dw) / 2, y + 14 + (h - 28 - dh) / 2, dw, dh); ctx.restore();
  if (v.frame === "browser") { ctx.fillStyle = "#0B1021"; ctx.beginPath(); ctx.roundRect(x, y, w, 52, [24, 24, 0, 0]); ctx.fill(); ctx.fillStyle = "#fff"; ctx.font = "600 20px Sora"; ctx.fillText("preview • yoursite.com", x + 84, y + 33); ["#FF5F57", "#FEBC2E", "#28C840"].forEach((col, i) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 24 + i * 22, y + 26, 7, 0, Math.PI * 2); ctx.fill(); }); }
  if (v.frame === "phone") { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(x + w / 2 - 55, y + 28, 110, 24, 12); ctx.fill(); }
  return { text: "Mockup rendered at 1200 × 900.", html: `<canvas class="ncw-canvas" width="${W}" height="${H}" data-source-canvas></canvas>`, canvas, actions: [{ label: "Download mockup PNG", run: () => canvasDownload(canvas, "mockup-preview.png") }] };
});

/* ---------- Shared helpers (timecode, text measure, csv, base64) ---------- */
function capitalize(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function capitalizeWords(s) { return String(s || "").split(/\s+/).map(capitalize).join(" "); }
function hashSeed(s) { let h = 7; for (let i = 0; i < String(s).length; i++) h = (Math.imul(h, 31) + String(s).charCodeAt(i)) >>> 0; return h || 7; }
function parseTimecode(tc, fps) { const m = String(tc || "").trim().match(/^(\d+):([0-5]?\d):([0-5]?\d)[:;](\d{1,2})$/); if (!m) throw new Error("Use HH:MM:SS:FF format."); const f = Number(m[4]); if (f >= fps) throw new Error("Frame value must be below FPS."); return (((Number(m[1]) * 3600) + (Number(m[2]) * 60) + Number(m[3])) * fps) + f; }
function formatTimecode(totalFrames, fps) { totalFrames = Math.max(0, Math.round(totalFrames)); const f = totalFrames % fps, s = Math.floor(totalFrames / fps) % 60, m = Math.floor(totalFrames / (fps * 60)) % 60, h = Math.floor(totalFrames / (fps * 3600)); return `${pad2(h)}:${pad2(m)}:${pad2(s)}:${pad2(f)}`; }
function formatClock(seconds) { seconds = Math.max(0, Math.round(seconds)); const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60; return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`; }
function measureTextPx(str, px = 16, bold = false) { let w = 0; for (const ch of String(str || "")) { let cw = 8; if (ch === " ") cw = 4.5; else if ("ilj.,:;'!|".includes(ch)) cw = 4; else if ("mwMW".includes(ch)) cw = 13; else if (ch >= "A" && ch <= "Z") cw = 10.5; else if (ch >= "0" && ch <= "9") cw = 9; else if ("-—·•".includes(ch)) cw = 6; w += cw; } return w * (px / 16) * (bold ? 1.06 : 1); }
function b64urlDecode(str) { str = String(str).replace(/-/g, "+").replace(/_/g, "/"); while (str.length % 4) str += "="; const bin = atob(str); const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0)); return new TextDecoder().decode(bytes); }
function b64EncodeText(str) { const bytes = new TextEncoder().encode(String(str)); let bin = ""; bytes.forEach((b) => { bin += String.fromCharCode(b); }); return btoa(bin); }
function parseCsv(text) {
  const rows = []; let row = [], cur = "", inQ = false; const s = String(text || "");
  for (let i = 0; i < s.length; i++) { const ch = s[i]; if (inQ) { if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') inQ = false; else cur += ch; } else if (ch === '"') inQ = true; else if (ch === ",") { row.push(cur); cur = ""; } else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; } else if (ch !== "\r") cur += ch; }
  row.push(cur); rows.push(row); return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}
function toCsv(rows) { return rows.map((r) => r.map((c) => { const s = String(c ?? ""); return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s; }).join(",")).join("\n"); }

/* ---------- Category 3: Creator & Video Production (Tools 25–36) ---------- */
T("Multi-Platform Image & Thumbnail Cropper", "creator", "One-click center crop/export for Instagram, YouTube, LinkedIn and WhatsApp DP sizes.", [
  FIELD.file("image", "Image"), FIELD.select("target", "Target size", "square", [["square", "Instagram 1:1 — 1080×1080"], ["portrait", "Portrait 4:5 — 1080×1350"], ["story", "Story/Reel 9:16 — 1080×1920"], ["youtube", "YouTube 16:9 — 1920×1080"], ["linkedin", "LinkedIn 1.91:1 — 1200×627"], ["dp", "WhatsApp DP 1:1 — 640×640"]])
], async (v) => {
  const dims = { square: [1080, 1080], portrait: [1080, 1350], story: [1080, 1920], youtube: [1920, 1080], linkedin: [1200, 627], dp: [640, 640] }[v.target];
  const src = await imageCanvas(v.image?.[0] || v.image, 1400);
  const tr = dims[0] / dims[1], sr = src.width / src.height; let sw, sh, sx, sy;
  if (sr > tr) { sh = src.height; sw = Math.round(sh * tr); sx = Math.round((src.width - sw) / 2); sy = 0; } else { sw = src.width; sh = Math.round(sw / tr); sx = 0; sy = Math.round((src.height - sh) / 2); }
  const c = document.createElement("canvas"); c.width = dims[0]; c.height = dims[1]; c.getContext("2d").drawImage(src, sx, sy, sw, sh, 0, 0, dims[0], dims[1]);
  return { text: `Cropped ${sw}×${sh}px window from source → exported ${dims[0]}×${dims[1]}px.`, html: `<canvas class="ncw-canvas" width="${dims[0]}" height="${dims[1]}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download cropped PNG", run: () => canvasDownload(c, `crop-${v.target}.png`) }] };
});

T("Video Bitrate & Storage Calculator", "creator", "Exact file sizes from bitrate and duration, plus storage planning for an hour of footage.", [
  FIELD.number("duration", "Duration (seconds)", 60, { min: 1 }), FIELD.number("bitrate", "Video bitrate (Mbps)", 16, { min: .1, step: .1 }), FIELD.number("audio", "Audio (kbps)", 256, { min: 0 }), FIELD.number("overhead", "Container overhead %", 2, { min: 0, max: 20 })
], (v) => {
  const sec = num(v.duration, 60), mbps = num(v.bitrate, 16) + num(v.audio, 256) / 1000, mb = mbps * sec / 8 * (1 + num(v.overhead, 2) / 100);
  return `Clip size: ${fmt(mb, 2)} MB (${fmt(mb / 1024, 3)} GB)\nOne hour at this rate: ${fmt(mb / sec * 3600 / 1024, 2)} GB\n10 hours: ${fmt(mb / sec * 36000 / 1024, 1)} GB\n\nPlanning rule: keep 20% free space on the export drive; archive camera originals separately from edited masters.`;
});

T("Aspect Ratio & Resolution Calculator", "creator", "Exact dimensions and crop/pad math for 16:9, 9:16, 4:5, 1:1 and 21:9 — works offline in your browser.", [
  FIELD.number("sw", "Source width px", 1920, { min: 16 }), FIELD.number("sh", "Source height px", 1080, { min: 16 }), FIELD.select("target", "Target ratio", "9:16", [["9:16", "9:16 vertical"], ["16:9", "16:9 landscape"], ["1:1", "1:1 square"], ["4:5", "4:5 portrait"], ["21:9", "21:9 ultrawide"]])
], (v) => {
  const ratios = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350], "21:9": [2560, 1080] }; const [tw, th] = ratios[v.target]; const sw = num(v.sw, 1920), sh = num(v.sh, 1080);
  const scaleFill = Math.max(tw / sw, th / sh), cropW = Math.round(tw / scaleFill), cropH = Math.round(th / scaleFill);
  const scaleFit = Math.min(tw / sw, th / sh);
  return `Source: ${int(sw)}×${int(sh)}px (${fmt(sw / sh, 3)}:1)\nTarget: ${tw}×${th}px (${fmt(tw / th, 3)}:1)\nCenter-crop window: ${int(cropW)}×${int(cropH)}px (scale ${(scaleFill * 100).toFixed(1)}%)\nLetterbox fit: ${int(sw * scaleFit)}×${int(sh * scaleFit)}px inside target\n\nKeep faces and key text inside the center crop window.`;
});

T("Video Thumbnail Frame Grabber", "creator", "Load a local video, scrub to any moment, and export a crisp PNG/JPG still.", [
  FIELD.file("video", "Video file", "video/*"), FIELD.number("at", "Jump to (seconds)", 5, { min: 0, step: .5 }), FIELD.select("format", "Export format", "png", [["png", "PNG"], ["jpeg", "JPG"]])
], (v) => ({ text: "Load a video above, press Play/scrub in the player, then use Grab frame. The still downloads at native video resolution.", html: `<div class="ncw-frame-grab" data-frame-grab></div>` }), { mount(root, ctx) {
  const host = $("[data-frame-grab]", ctx.outputEl); if (!host) return;
  const vals = ctx.values(); const file = vals.video?.[0] || vals.video;
  if (!(file instanceof File)) { host.innerHTML = `<p>Select a local video file above to start grabbing frames. Nothing is uploaded.</p>`; return; }
  const url = URL.createObjectURL(file);
  host.innerHTML = `<video controls playsinline preload="metadata" style="max-width:100%;border-radius:12px" data-grab-video src="${url}"></video><div class="ncw-timer-actions"><button type="button" class="btn btn--primary btn--small" data-grab-frame>Grab frame</button><button type="button" class="btn btn--tonal btn--small" data-grab-download disabled>Download grabbed frame</button></div><canvas class="ncw-canvas" data-grab-canvas style="display:none"></canvas>`;
  const video = $("[data-grab-video]", host); const canvas = $("[data-grab-canvas]", host); const dl = $("[data-grab-download]", host);
  video.addEventListener("loadedmetadata", () => { const at = clamp(num(ctx.values().at, 5), 0, Math.max(0, video.duration || 0)); video.currentTime = at; });
  ctx.cleanup.push(() => URL.revokeObjectURL(url));
  host.addEventListener("click", (e) => {
    if (e.target.closest("[data-grab-download]")) { const mime = ctx.values().format === "jpeg" ? "image/jpeg" : "image/png"; const stamp = String(video.currentTime.toFixed(1)).replace(".", "-"); canvas.toBlob((b) => b && downloadBlob(`frame-${stamp}s.${mime === "image/jpeg" ? "jpg" : "png"}`, b), mime, .92); return; }
    if (!e.target.closest("[data-grab-frame]")) return;
    const doGrab = () => { canvas.width = video.videoWidth || 1280; canvas.height = video.videoHeight || 720; canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height); canvas.style.display = "block"; if (dl) dl.disabled = false; toast(`Frame grabbed at ${fmt(video.currentTime, 1)}s`); };
    if (video.readyState >= 2) doGrab(); else video.addEventListener("loadeddata", doGrab, { once: true });
  });
} });

T("Watermark & Logo Overlay Tool", "creator", "Text or logo watermark with opacity, position, scale and tiled options, exported as PNG.", [
  FIELD.file("image", "Base image"), FIELD.file("logo", "Logo overlay (optional)"), FIELD.text("text", "Text watermark", "CREATIVE WORLD"), FIELD.range("opacity", "Opacity %", 55, { min: 5, max: 100 }), FIELD.select("position", "Position", "bottom-right", [["bottom-right", "Bottom right"], ["bottom-left", "Bottom left"], ["top-right", "Top right"], ["top-left", "Top left"], ["center", "Center"], ["tile", "Tile"]]), FIELD.range("scale", "Size %", 42, { min: 10, max: 120 })
], async (v) => {
  const baseFile = v.image?.[0] || v.image;
  const logoFile = v.logo?.[0] || v.logo;
  const canvas = await imageCanvas(baseFile, baseFile ? 1000 : 720);
  const ctx = canvas.getContext("2d");
  const size = Math.round(Math.min(canvas.width, canvas.height) * num(v.scale, 42) / 100);
  let loadedLogo = null;
  if (logoFile instanceof File) {
    loadedLogo = await loadImageFile(logoFile);
  }
  ctx.save(); ctx.globalAlpha = num(v.opacity, 55) / 100;
  const drawMark = (x, y) => {
    if (loadedLogo) {
      const h = size * loadedLogo.img.naturalHeight / Math.max(1, loadedLogo.img.naturalWidth);
      ctx.drawImage(loadedLogo.img, x, y, size, h);
    } else {
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 4;
      ctx.font = `700 ${Math.max(14, Math.round(size * .22))}px Sora, sans-serif`; ctx.textAlign = "center";
      const t = String(v.text || "CREATIVE WORLD");
      ctx.strokeText(t, x + size / 2, y + size * .28); ctx.fillText(t, x + size / 2, y + size * .28);
    }
  };
  if (v.position === "tile") { for (let y = 30; y < canvas.height; y += Math.max(28, size * .8)) for (let x = 20; x < canvas.width; x += Math.max(40, size * 1.15)) drawMark(x, y); }
  else { const x = v.position.includes("left") ? 24 : v.position === "center" ? (canvas.width - size) / 2 : canvas.width - size - 24; const y = v.position.startsWith("top") ? 24 : v.position === "center" ? (canvas.height - size * .35) / 2 : canvas.height - size * .35 - 24; drawMark(x, y); }
  ctx.restore();
  if (loadedLogo?.url) setTimeout(() => URL.revokeObjectURL(loadedLogo.url), 600);
  return { text: "Watermark applied locally. Download PNG below.", html: `<canvas class="ncw-canvas" width="${canvas.width}" height="${canvas.height}" data-source-canvas></canvas>`, canvas, actions: [{ label: "Download PNG", run: () => canvasDownload(canvas, "watermarked.png") }] };
});

T("YouTube & Instagram Safe-Zone Overlay Checker", "creator", "1080×1920 Reels/Shorts/TikTok guide with UI danger zones and caption-safe framing.", [
  FIELD.select("platform", "Platform", "reels", [["reels", "Instagram Reels"], ["shorts", "YouTube Shorts"], ["tiktok", "TikTok"]]), FIELD.number("margin", "Extra margin px", 36, { min: 0, max: 160 })
], (v) => {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 1080, 1920); g.addColorStop(0, "#1E78FF"); g.addColorStop(.55, "#6C3CE9"); g.addColorStop(1, "#D41EE8"); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = "rgba(0,0,0,.38)"; x.fillRect(0, 0, 1080, 250 + num(v.margin, 36)); x.fillRect(0, 1530 - num(v.margin, 36), 1080, 390 + num(v.margin, 36)); x.fillStyle = "rgba(0,0,0,.30)"; x.fillRect(875, 850, 205, 680);
  x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = 4; x.setLineDash([18, 14]); x.strokeRect(48, 300, 984, 1190); x.beginPath(); x.moveTo(540, 0); x.lineTo(540, 1920); x.moveTo(0, 960); x.lineTo(1080, 960); x.stroke(); x.setLineDash([]);
  x.fillStyle = "#fff"; x.textAlign = "center"; x.font = "700 40px Sora, sans-serif"; x.fillText("KEEP KEY CONTENT IN SAFE AREA", 540, 970); x.font = "500 28px Sora"; x.fillText(`${v.platform.toUpperCase()} • 1080 × 1920`, 540, 1012); x.font = "700 26px Sora"; x.fillText("PROFILE / UI ZONE", 540, 110); x.fillText("CAPTIONS / CTA ZONE", 540, 1850); x.fillText("BUTTONS", 980, 800);
  return { text: "Safe-zone overlay at 1080×1920. Place above your edit at 35–50% opacity. Faces, offers and end-frame CTA stay inside the dashed box.", html: `<canvas class="ncw-canvas ncw-canvas--tall" width="1080" height="1920" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download overlay PNG", run: () => canvasDownload(c, `${v.platform}-safe-zone.png`) }] };
});

T("Video Timecode & Frame Counter Calculator", "creator", "Add/subtract frames and seconds at 24, 25, 30 or 60 fps in HH:MM:SS:FF.", [
  FIELD.text("start", "Start timecode", "00:01:00:00"), FIELD.select("fps", "Frame rate", "25", [["24", "24 fps"], ["25", "25 fps"], ["30", "30 fps"], ["60", "60 fps"]]), FIELD.number("deltaFrames", "Add/subtract frames", 125, { step: 1 }), FIELD.number("deltaSeconds", "Add/subtract seconds", 0, { step: 1 })
], (v) => {
  const fps = Number(v.fps), start = parseTimecode(v.start, fps), total = start + Math.round(num(v.deltaFrames)) + Math.round(num(v.deltaSeconds) * fps);
  return `Start: ${formatTimecode(start, fps)} (${int(start)} frames)\nResult: ${formatTimecode(total, fps)} (${int(total)} frames)\nElapsed: ${fmt(total / fps, 3)} seconds (${formatClock(total / fps)})`;
});

T("YouTube Tag, Description & Chapter Formatter", "creator", "Clean chapters, SEO description and tag string ready to paste into YouTube Studio.", [
  FIELD.text("title", "Video title", "5 Reels Hooks That Stop the Scroll"), FIELD.textarea("chapters", "Timed chapters (seconds - title)", "0 - The hook problem\n12 - Fix #1: result first\n35 - Fix #2: captions\n58 - Free tools + CTA", { rows: 5 }), FIELD.textarea("tags", "Tags (comma separated)", "reels editing, video editor hisar, youtube tips", { rows: 2 }), FIELD.text("link", "Main link", "https://example.com")
], (v) => {
  let auto = 0; const chapters = String(v.chapters || "").split("\n").map((x) => x.trim()).filter(Boolean).map((line) => { const m = line.match(/^(?:(\d+(?::\d{2}){0,2})\s*[-–—]\s*)?(.*)$/); let sec; if (m[1]) sec = m[1].split(":").reduce((a, n) => a * 60 + Number(n), 0); else { sec = auto; auto += 30; } return { sec, title: (m[2] || line).trim() }; }).sort((a, b) => a.sec - b.sec);
  if (chapters.length && chapters[0].sec !== 0) chapters.unshift({ sec: 0, title: "Start" });
  const tags = String(v.tags || "").split(",").map((x) => x.trim()).filter(Boolean);
  const desc = `${v.title}\n\nChapters:\n${chapters.map((c) => `${formatClock(c.sec)} ${c.title}`).join("\n")}\n\nTools & links:\n${v.link}\n\nMade by Natwar Creative World — Hisar → Worldwide.`;
  return `DESCRIPTION\n${desc}\n\nTAGS (${tags.length})\n${tags.join(", ")}\n\nFirst tag (exact-match boost): ${tags[0] || "—"}`;
});

T("Audio/Video Production Rate Estimator", "creator", "Estimate edit/design quotes from duration, complexity and rush in INR or USD.", [
  FIELD.select("currency", "Currency", "INR", [["INR", "INR ₹"], ["USD", "USD $"]]), FIELD.number("hours", "Estimated editing hours", 10, { min: .5, step: .5 }), FIELD.number("rate", "Hourly rate", 900, { min: 0 }), FIELD.select("complexity", "Complexity", "standard", [["simple", "Simple cuts"], ["standard", "Standard + grade/sound"], ["motion", "Motion-heavy"]]), FIELD.range("rush", "Rush premium %", 0, { min: 0, max: 150 })
], (v) => {
  const cur = v.currency === "USD" ? "$" : "₹"; const mult = { simple: .8, standard: 1, motion: 1.45 }[v.complexity] || 1;
  const base = num(v.hours, 10) * num(v.rate, 900) * mult; const total = base * (1 + num(v.rush, 0) / 100);
  return `Base production: ${money(base, cur)}\nRush adjustment: +${v.rush}%\nQuote range: ${money(total * .9, cur)} – ${money(total * 1.15, cur)}\n\nState deliverables, revision rounds and delivery date in writing before starting.`;
});

T("Indian Festival & Marketing Calendar", "creator", "Countdowns to major Indian festivals with campaign ideas and .ics calendar export.", [
  FIELD.date("from", "Count from date", new Date().toISOString().slice(0, 10)), FIELD.check("ideas", "Include campaign ideas", true)
], (v) => {
  const from = new Date((v.from || new Date().toISOString().slice(0, 10)) + "T00:00:00");
  const fixed = [
    ["Makar Sankranti", 1, 14, "Harvest offers, kite visuals, new-season launches"],
    ["Independence Day", 8, 15, "Patriotic local pride posts; avoid discount-heavy clichés"],
    ["Christmas", 12, 25, "Year-end offers, café specials, gift guides"]
  ];
  const dated = [
    ["Holi", "2026-03-04", "Color runs, café specials, skin-care awareness (with care)"],
    ["Eid al-Fitr", "2026-03-20", "Festive menus, family offers, respectful greetings"],
    ["Eid al-Adha", "2026-05-27", "Community greetings, family dining"],
    ["Raksha Bandhan", "2026-08-28", "Sibling gifts, family restaurants, clinic family checkups"],
    ["Diwali", "2026-11-08", "Lighting, sweets, property possession stories, festive offers"]
  ];
  const items = [];
  fixed.forEach(([name, m, d, idea]) => { let dt = new Date(from.getFullYear(), m - 1, d); if (dt < from) dt = new Date(from.getFullYear() + 1, m - 1, d); items.push({ name, date: dt, idea }); });
  dated.forEach(([name, iso, idea]) => { const dt = new Date(iso + "T00:00:00"); if (dt >= from) items.push({ name, date: dt, idea }); });
  items.sort((a, b) => a.date - b.date);
  const lines = items.map((it) => { const days = Math.ceil((it.date - from) / 86400000); return `${it.date.toISOString().slice(0, 10)} · in ${days} day(s) · ${it.name}${v.ideas ? " — " + it.idea : ""}`; });
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Natwar Creative World//Festival Calendar//EN", ...items.map((it) => { const d = it.date.toISOString().slice(0, 10).replaceAll("-", ""); return `BEGIN:VEVENT\nUID:${slugify(it.name)}-${d}@creativeworld\nDTSTART;VALUE=DATE:${d}\nSUMMARY:${it.name} — Natwar Creative World campaign\nDESCRIPTION:${it.idea.replaceAll(",", "\\,")}\nEND:VEVENT`; }), "END:VCALENDAR"].join("\n");
  return { text: lines.join("\n"), actions: [{ label: "Download .ics calendar", run: () => downloadText("indian-festival-calendar.ics", ics, "text/calendar;charset=utf-8") }] };
});

T("QR Code Generator", "creator", "WhatsApp, UPI, website, Wi-Fi payloads and vCard QR codes with PNG/SVG export.", [
  FIELD.select("type", "QR type", "website", [["website", "Website / link"], ["whatsapp", "WhatsApp message"], ["upi", "UPI payment"], ["wifi", "Wi-Fi login"], ["vcard", "vCard contact"]]), FIELD.text("content", "Website URL / text", "https://natwarrathore.in"), FIELD.text("phone", "WhatsApp phone (for WhatsApp type)", "919241111191"), FIELD.text("upi", "UPI ID (for UPI type)", "yourname@upi"), FIELD.number("amount", "UPI amount ₹ (optional)", 0, { min: 0 }), FIELD.text("ssid", "Wi-Fi SSID", "CreativeWorld"), FIELD.text("wifiPass", "Wi-Fi password", ""), FIELD.text("vName", "Contact name (vCard)", "Natwar Rathore"), FIELD.text("vPhone", "vCard phone", "+919241111191"), FIELD.select("ec", "Error correction", "M", [["L", "L 7%"], ["M", "M 15%"], ["Q", "Q 25%"], ["H", "H 30%"]])
], async (v) => {
  let payload = String(v.content || "").trim();
  if (v.type === "whatsapp") payload = `https://wa.me/${String(v.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(payload)}`;
  else if (v.type === "upi") payload = `upi://pay?pa=${encodeURIComponent(v.upi || "")}&pn=Creative%20World${num(v.amount) ? "&am=" + num(v.amount) + "&cu=INR" : ""}`;
  else if (v.type === "wifi") payload = `WIFI:T:WPA;S:${v.ssid || ""};P:${v.wifiPass || ""};;`;
  else if (v.type === "vcard") payload = `BEGIN:VCARD\nVERSION:3.0\nFN:${v.vName || ""}\nTEL:${v.vPhone || ""}\nEND:VCARD`;
  if (!payload) throw new Error("Enter QR content.");
  const qr = await makeQrCanvas(payload, v.ec || "M");
  return { text: payload, html: `<canvas class="ncw-canvas ncw-canvas--small" width="768" height="768" data-source-canvas></canvas>`, canvas: qr.canvas, actions: [{ label: "Download QR PNG", run: () => canvasDownload(qr.canvas, "qr-code.png") }, { label: "Download QR SVG", run: () => downloadText("qr-code.svg", qr.svg, "image/svg+xml;charset=utf-8") }] };
});

T("WhatsApp Direct Link & Message Generator", "creator", "wa.me link with a pre-filled message, character count and QR export — ideal for quick chat buttons.", [
  FIELD.text("phone", "Phone with country code", "919241111191"), FIELD.textarea("message", "Pre-filled message", "Hi Natwar, I want a free quote for a logo and reels package.", { rows: 3 })
], async (v) => {
  const digits = String(v.phone || "").replace(/\D/g, ""); if (digits.length < 8) throw new Error("Enter the phone number with country code, digits only.");
  const msg = String(v.message || ""); const link = `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  let qr = null; try { qr = await makeQrCanvas(link); } catch {}
  return { text: `Link: ${link}\n\nMessage characters: ${msg.length} (URL-encoded length: ${encodeURIComponent(msg).length})`, html: qr ? `<canvas class="ncw-canvas ncw-canvas--small" width="768" height="768" data-source-canvas></canvas>` : "", canvas: qr?.canvas, actions: qr ? [{ label: "Download QR PNG", run: () => canvasDownload(qr.canvas, "whatsapp-link-qr.png") }] : [] };
});

/* ---------- Category 4: SEO & Web Developer (Tools 37–48) ---------- */
T("Meta Tag & Open Graph Generator", "seo", "Complete title/meta/Open Graph/Twitter tags with a Google SERP preview and pixel-width checks.", [
  FIELD.text("title", "Page title", "Best Video Editor in Hisar | Natwar Creative World"), FIELD.textarea("desc", "Meta description", "Logos, Reels, YouTube edits and AI video from Hisar to the world. Fast turnaround, revisions included.", { rows: 3 }), FIELD.text("url", "Canonical URL", "https://example.com/"), FIELD.text("image", "Share image URL", "https://example.com/media/og.jpg"), FIELD.select("type", "OG type", "website", [["website", "Website"], ["article", "Article"]])
], (v) => {
  const title = String(v.title || ""), desc = String(v.desc || ""), tw = measureTextPx(title, 20, false), dw = measureTextPx(desc, 14, false);
  const tags = `<title>${esc(title)}</title>\n<meta name="description" content="${esc(desc)}">\n<link rel="canonical" href="${esc(v.url)}">\n<meta property="og:type" content="${v.type}">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(desc)}">\n<meta property="og:url" content="${esc(v.url)}">\n<meta property="og:image" content="${esc(v.image)}">\n<meta name="twitter:card" content="summary_large_image">`;
  const html = `<div class="ncw-serp"><div class="ncw-serp-url">${esc(v.url.replace(/^https?:\/\//, ""))} <span>▾</span></div><div class="ncw-serp-title">${esc(title)}</div><p>${esc(desc)}</p><div class="ncw-serp-meta">Title ≈ ${Math.round(tw)}px ${tw <= 600 ? "✓" : "— may truncate"} · Description ≈ ${Math.round(dw)}px ${dw <= 920 ? "✓" : "— trim it"}</div></div>`;
  return { html, text: tags, actions: [{ label: "Download meta tags .html", run: () => downloadText("meta-tags.html", tags) }] };
});

T("On-Page SEO HTML Auditor", "seo", "Paste page HTML and score title, headings, alt text, canonical, OG tags, schema and links.", [
  FIELD.textarea("html", "Page HTML source", '<html lang="en"><head><title>Example Clinic Hisar | Treatments & Booking</title><meta name="description" content="Clinics in Hisar explaining treatments simply in Hindi and English. Book on WhatsApp."></head><body><h1>Clinic in Hisar</h1><img src="doctor.jpg" alt="Doctor explaining treatment"><a href="/treatments/">Treatments</a></body></html>', { rows: 9 })
], (v) => {
  const doc = new DOMParser().parseFromString(String(v.html || ""), "text/html");
  const title = doc.querySelector("title")?.textContent.trim() || ""; const desc = doc.querySelector('meta[name="description"]')?.getAttribute("content") || "";
  const h1s = doc.querySelectorAll("h1").length; const imgs = [...doc.querySelectorAll("img")]; const altOk = imgs.filter((i) => (i.getAttribute("alt") || "").trim()).length;
  const links = [...doc.querySelectorAll("a[href]")]; const internal = links.filter((a) => { try { return new URL(a.getAttribute("href"), "https://example.com").origin === "https://example.com"; } catch { return a.getAttribute("href")?.startsWith("/"); } }).length;
  const checks = [
    ["Title present & 30–65 chars", title.length >= 30 && title.length <= 65, title ? `${title.length} chars` : "missing"],
    ["Meta description 120–160 chars", desc.length >= 120 && desc.length <= 160, desc ? `${desc.length} chars` : "missing"],
    ["Exactly one H1", h1s === 1, `${h1s} found`],
    ["Images have alt text", imgs.length === 0 || altOk === imgs.length, `${altOk}/${imgs.length}`],
    ["Canonical link", Boolean(doc.querySelector('link[rel="canonical"]')), doc.querySelector('link[rel="canonical"]')?.getAttribute("href") || "missing"],
    ["Open Graph title/image", Boolean(doc.querySelector('meta[property="og:title"]')) && Boolean(doc.querySelector('meta[property="og:image"]')), "check tags"],
    ["JSON-LD schema present", Boolean(doc.querySelector('script[type="application/ld+json"]')), "structured data"],
    ["Viewport meta", Boolean(doc.querySelector('meta[name="viewport"]')), "mobile"],
    ["Internal links ≥3", internal >= 3, `${internal} internal`],
    ["Document language set", Boolean(doc.documentElement.getAttribute("lang")), doc.documentElement.getAttribute("lang") || "missing"]
  ];
  const score = Math.round(checks.filter((c) => c[1]).length / checks.length * 100);
  return `On-page score: ${score}/100\n\n${checks.map((c) => `${c[1] ? "[PASS]" : "[FIX]"} ${c[0]} — ${c[2]}`).join("\n")}`;
});

T("XML Sitemap Generator", "seo", "Paste URLs to generate a valid sitemap.xml with lastmod, priorities and deduplication.", [
  FIELD.textarea("urls", "URLs (one per line)", "https://example.com/\nhttps://example.com/services/\nhttps://example.com/blog/", { rows: 6 }), FIELD.select("freq", "Default changefreq", "weekly", [["weekly", "Weekly"], ["daily", "Daily"], ["monthly", "Monthly"]]), FIELD.number("priority", "Default priority (0–1)", .8, { min: 0, max: 1, step: .1 })
], (v) => {
  const urls = [...new Set(String(v.urls || "").split("\n").map((x) => x.trim()).filter(Boolean))].filter((u) => { try { new URL(u); return true; } catch { return false; } });
  const today = new Date().toISOString().slice(0, 10); const pri = clamp(num(v.priority, .8), 0, 1);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${v.freq}</changefreq>\n    <priority>${fmt(pri, 1)}</priority>\n  </url>`).join("\n")}\n</urlset>`;
  return { text: xml, actions: [{ label: "Download sitemap.xml", run: () => downloadText("sitemap.xml", xml, "application/xml;charset=utf-8") }] };
});

T("LocalBusiness & FAQ Schema JSON-LD Generator", "seo", "Valid ProfessionalService/LocalBusiness, Article, FAQ or VideoObject JSON-LD for rich results.", [
  FIELD.select("kind", "Schema type", "LocalBusiness", [["LocalBusiness", "LocalBusiness / ProfessionalService"], ["Article", "BlogPosting"], ["FAQPage", "FAQPage"], ["VideoObject", "VideoObject"]]), FIELD.text("name", "Business / article name", "Natwar Creative World"), FIELD.textarea("desc", "Description", "Graphic design, video editing and AI content studio in Hisar, serving India and worldwide.", { rows: 3 }), FIELD.text("url", "URL", "https://natwarrathore.in/"), FIELD.text("phone", "Phone", "+91 92411 11191"), FIELD.text("image", "Image URL", "https://natwarrathore.in/media/hero-poster.jpg")
], (v) => {
  let schema;
  if (v.kind === "Article") schema = { "@context": "https://schema.org", "@type": "BlogPosting", headline: v.name, description: v.desc, author: { "@type": "Person", name: "Natwar Rathore" }, publisher: { "@type": "Organization", name: "Natwar Creative World" }, mainEntityOfPage: v.url, image: [v.image] };
  else if (v.kind === "FAQPage") schema = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: v.name, acceptedAnswer: { "@type": "Answer", "text": v.desc } }] };
  else if (v.kind === "VideoObject") schema = { "@context": "https://schema.org", "@type": "VideoObject", name: v.name, description: v.desc, thumbnailUrl: [v.image], uploadDate: new Date().toISOString(), contentUrl: v.url };
  else schema = { "@context": "https://schema.org", "@type": "ProfessionalService", name: v.name, description: v.desc, url: v.url, telephone: String(v.phone || "").replace(/\s/g, ""), address: { "@type": "PostalAddress", addressLocality: "Hisar", addressRegion: "Haryana", addressCountry: "IN" }, areaServed: ["Hisar", "India", "Worldwide"], knowsLanguage: ["hi", "en"] };
  const block = `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2)}\n</scr` + `ipt>`;
  return { text: block, actions: [{ label: "Download JSON-LD", run: () => downloadText("schema.jsonld.txt", block) }] };
});

T("Robots.txt Generator", "seo", "Visual crawl rules for search engines and AI crawlers with instant download.", [
  FIELD.text("disallow", "Disallow paths (comma separated)", "/admin/, /search/"), FIELD.check("aiBots", "Block AI training crawlers", false), FIELD.text("sitemap", "Sitemap URL", "https://example.com/sitemap.xml")
], (v) => {
  const dis = String(v.disallow || "").split(",").map((x) => x.trim()).filter(Boolean);
  let out = `User-agent: *\nAllow: /\n` + dis.map((p) => `Disallow: ${p.startsWith("/") ? p : "/" + p}`).join("\n") + `\nSitemap: ${v.sitemap || "https://example.com/sitemap.xml"}`;
  if (v.aiBots) out += `\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: CCBot\nDisallow: /`;
  return { text: out, actions: [{ label: "Download robots.txt", run: () => downloadText("robots.txt", out) }] };
});

T("UTM Campaign Link Builder", "seo", "Tracked URLs with WhatsApp/Instagram/YouTube/QR presets and QR export.", [
  FIELD.text("url", "Destination URL", "https://example.com/offer"), FIELD.text("source", "utm_source", "instagram"), FIELD.text("medium", "utm_medium", "social"), FIELD.text("campaign", "utm_campaign", "festival-sale"), FIELD.text("term", "utm_term (optional)", ""), FIELD.text("content", "utm_content (optional)", "")
], async (v) => {
  const u = new URL(v.url || "https://example.com"); u.searchParams.set("utm_source", v.source || ""); u.searchParams.set("utm_medium", v.medium || ""); u.searchParams.set("utm_campaign", v.campaign || ""); if (v.term) u.searchParams.set("utm_term", v.term); if (v.content) u.searchParams.set("utm_content", v.content);
  const out = u.toString(); const qr = await makeQrCanvas(out);
  return { text: out, html: `<canvas class="ncw-canvas ncw-canvas--small" width="768" height="768" data-source-canvas></canvas>`, canvas: qr.canvas, actions: [{ label: "Download QR PNG", run: () => canvasDownload(qr.canvas, "utm-qr.png") }, { label: "Download QR SVG", run: () => downloadText("utm-qr.svg", qr.svg, "image/svg+xml;charset=utf-8") }] };
});

T("Keyword Density & Readability Analyzer", "seo", "Word frequencies, 1–3 word phrases, reading time and Flesch readability.", [
  FIELD.textarea("text", "Text to analyze", "Reels editing is not only cutting clips. A strong reel starts with a two-second hook, uses captions people can read on mute, and ends with a reason to watch again. This guide explains hooks, pacing, captions and export settings for Indian creators.", { rows: 9 })
], (v) => {
  const text = String(v.text || ""); const words = text.toLowerCase().match(/[\p{L}\p{N}']+/gu) || []; const sentences = Math.max(1, (text.match(/[.!?]+/g) || []).length);
  const syll = words.reduce((a, w) => a + Math.max(1, (w.match(/[aeiouy]+/gi) || []).length), 0);
  const freq = {}; words.forEach((w) => { if (w.length > 2) freq[w] = (freq[w] || 0) + 1; }); const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const phrases = {}; for (let i = 0; i + 2 < words.length; i++) { const p = words.slice(i, i + 3).join(" "); phrases[p] = (phrases[p] || 0) + 1; } const topP = Object.entries(phrases).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const flesch = Math.max(0, Math.min(100, 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syll / Math.max(1, words.length))));
  return `Words: ${int(words.length)} · Sentences: ${int(sentences)} · Reading: ${Math.max(1, Math.round(words.length / 220))} min · Speaking: ${Math.max(1, Math.round(words.length / 130))} min\nFlesch ≈ ${fmt(flesch, 0)}/100 (${flesch > 70 ? "easy" : flesch > 50 ? "fairly easy" : "dense"})\n\nTop words:\n${top.map(([w, c]) => `${w} — ${c} (${fmt(c / Math.max(1, words.length) * 100, 1)}%)`).join("\n")}\n\nTop 3-word phrases:\n${topP.map(([w, c]) => `${w} — ${c}`).join("\n")}`;
});

T("URL Slug & Cloudflare _redirects Generator", "seo", "Clean SEO slugs from titles plus Cloudflare Pages redirect rules, ready to paste into your project.", [
  FIELD.textarea("titles", "Titles (one per line)", "Best Video Editor in Hisar\n10 Reels Tips That Boost Reach", { rows: 4 }), FIELD.textarea("pairs", "Redirect pairs: old-path new-path status", "/old-page /new-page 301\n/blog/old-post /blog/new-post 302", { rows: 4 }), FIELD.text("domain", "Domain", "https://example.com")
], (v) => {
  const slugs = String(v.titles || "").split("\n").map((x) => x.trim()).filter(Boolean).map((t) => `/${slugify(t)}`);
  const domain = String(v.domain || "").replace(/\/+$/, "");
  const rules = String(v.pairs || "").split("\n").map((x) => x.trim()).filter(Boolean).map((line) => { const [from = "", to = "", code = "301"] = line.split(/\s+/); const clean = (p) => p && p.startsWith("/") ? p : "/" + String(p || ""); return `${clean(from)} ${to.startsWith("http") ? to : domain + clean(to)} ${["301", "302", "307", "308"].includes(code) ? code : "301"}`; });
  return `SLUGS\n${slugs.join("\n")}\n\n# Cloudflare Pages _redirects\n${rules.join("\n")}`;
});

T("HTML / CSS / JS Minifier & Beautifier", "seo", "Compress or format HTML, CSS and JavaScript cleanly in-browser with live size-savings readout.", [
  FIELD.select("lang", "Language", "js", [["js", "JavaScript"], ["css", "CSS"], ["html", "HTML"]]), FIELD.select("mode", "Mode", "minify", [["minify", "Minify"], ["pretty", "Beautify"]]), FIELD.textarea("code", "Code input", "const reel = { hook: 2, captions: true };\nfunction exportVideo(formats) { return formats.map(f => `reel_${f}.mp4`); }", { rows: 9 })
], (v) => {
  const src = String(v.code || ""); let out = src;
  if (v.lang === "css") out = v.mode === "minify" ? src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,>])\s*/g, "$1").trim() : src.replace(/\{/g, " {\n  ").replace(/;/g, ";\n  ").replace(/\}/g, "\n}\n").replace(/\n{3,}/g, "\n\n");
  else if (v.lang === "html") out = v.mode === "minify" ? src.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").replace(/>\s+</g, "><").trim() : src.replace(/></g, ">\n<").replace(/\n{2,}/g, "\n");
  else out = v.mode === "minify" ? src.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/;\s+/g, ";").trim() : src.replace(/\{/g, " {\n  ").replace(/\}/g, "\n}").replace(/;\s+/g, ";\n  ");
  const saved = src.length ? Math.max(0, (1 - out.length / src.length) * 100) : 0;
  return { text: `${out}\n\n---\nInput: ${src.length} chars · Output: ${out.length} chars · Saved: ${fmt(saved, 1)}%`, actions: [{ label: "Download processed code", run: () => downloadText(`processed.${v.lang === "js" ? "js" : v.lang}`, out) }] };
});

T("JSON Formatter & JSON ↔ CSV Converter", "seo", "Pretty/minify JSON, convert JSON to CSV, or parse CSV back to JSON with validation.", [
  FIELD.select("mode", "Mode", "format", [["format", "Format JSON"], ["minify", "Minify JSON"], ["toCsv", "JSON → CSV"], ["fromCsv", "CSV → JSON"]]), FIELD.textarea("input", "JSON or CSV input", '[{"name":"Reel","price":999},{"name":"Logo","price":4999}]', { rows: 8 })
], (v) => {
  if (v.mode === "fromCsv") { const rows = parseCsv(v.input); if (!rows.length) throw new Error("Paste CSV with a header row."); const [head, ...body] = rows; const obj = body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""]))); const out = JSON.stringify(obj, null, 2); return { text: out, actions: [{ label: "Download JSON", run: () => downloadText("converted.json", out, "application/json;charset=utf-8") }] }; }
  const data = JSON.parse(v.input);
  if (v.mode === "toCsv") { const arr = Array.isArray(data) ? data : [data]; const keys = [...new Set(arr.flatMap((o) => Object.keys(o || {})))]; const csv = toCsv([keys, ...arr.map((o) => keys.map((k) => typeof o[k] === "object" ? JSON.stringify(o[k]) : o[k]))]); return { text: csv, actions: [{ label: "Download CSV", run: () => downloadText("converted.csv", csv, "text/csv;charset=utf-8") }] }; }
  const out = v.mode === "minify" ? JSON.stringify(data) : JSON.stringify(data, null, 2);
  return { text: out, actions: [{ label: "Download JSON", run: () => downloadText("formatted.json", out, "application/json;charset=utf-8") }] };
});

T("Base64 & Image-to-DataURI Converter", "seo", "UTF-8 safe text encode/decode or convert an image file to a data URI without uploading it.", [
  FIELD.select("mode", "Mode", "encode", [["encode", "Encode text"], ["decode", "Decode text"], ["image", "Image → Data URI"]]), FIELD.textarea("text", "Text input", "Natwar Creative World — Hisar to the world ₹", { rows: 4 }), FIELD.file("image", "Image file")
], async (v) => {
  if (v.mode === "image") { const f = v.image?.[0] || v.image; if (!(f instanceof File)) throw new Error("Choose an image file for Data URI mode."); const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }); return { text: url, actions: [{ label: "Download data-uri .txt", run: () => downloadText("image-data-uri.txt", url) }] }; }
  if (v.mode === "decode") { const bytes = Uint8Array.from(atob(String(v.text || "").trim()), (c) => c.charCodeAt(0)); return new TextDecoder().decode(bytes); }
  return b64EncodeText(v.text || "");
}, { mount(root, ctx) {
  const fileIn = $('[data-field="image"]', root);
  const modeIn = $('[data-field="mode"]', root);
  if (fileIn && modeIn) {
    fileIn.addEventListener("change", () => {
      if (fileIn.files?.length) { modeIn.value = "image"; ctx.run(); }
    });
  }
} });

T("Regex Tester & Live Highlighter", "seo", "Test regular expressions with live match highlighting and capture groups.", [
  FIELD.text("pattern", "Pattern (without slashes)", "[A-Z][a-z]+"), FIELD.text("flags", "Flags", "g"), FIELD.textarea("text", "Test text", "Natwar Creative World — Reels, YouTube and AI Video from Hisar", { rows: 5 })
], (v) => {
  const flags = String(v.flags || ""); const re = new RegExp(v.pattern || "", flags.includes("g") ? flags : flags + "g");
  const text = String(v.text || ""); const matches = [...text.matchAll(re)];
  let html = "", last = 0;
  for (const m of matches) { html += esc(text.slice(last, m.index)) + `<mark>${esc(m[0])}</mark>`; last = m.index + Math.max(1, m[0].length); }
  html += esc(text.slice(last));
  const lines = matches.slice(0, 12).map((m, i) => `${i + 1}. "${m[0]}" @${m.index}${m.length > 1 ? " groups: " + m.slice(1).map((g) => JSON.stringify(g)).join(", ") : ""}`);
  return { text: `${matches.length} match(es) for /${v.pattern}/${flags}\n\n${lines.join("\n")}`, html: `<div class="ncw-regex-preview">${html || esc(text)}</div>` };
});

/* ---------- Category 5: Business, GST & Finance (Tools 49–63) ---------- */
function numberToIndianWords(n) {
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x) => x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : "");
  const three = (x) => (Math.floor(x / 100) ? ones[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");
  n = Math.round(Math.abs(Number(n) || 0)); if (!n) return "Zero";
  const crore = Math.floor(n / 10000000); n %= 10000000; const lakh = Math.floor(n / 100000); n %= 100000; const thou = Math.floor(n / 1000); const rest = n % 1000;
  return [crore ? three(crore) + " Crore" : "", lakh ? two(lakh) + " Lakh" : "", thou ? two(thou) + " Thousand" : "", rest ? three(rest) : ""].filter(Boolean).join(" ");
}
function parseItemLines(text) {
  return String(text || "").split("\n").map((x) => x.trim()).filter(Boolean).map((line) => { const parts = line.split("|").map((s) => s.trim()); return { desc: parts[0] || line, qty: num(parts[1], 1), rate: num(parts[2], 0), hsn: parts[3] || "" }; });
}
function printableDoc(title, bodyText) {
  const html = `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;max-width:820px;margin:36px auto;line-height:1.6;color:#111;padding:0 20px}pre{white-space:pre-wrap;font-family:Arial,sans-serif}h1{font-size:22px}</style><h1>${esc(title)}</h1><pre>${esc(bodyText)}</pre><script>window.print()<\/script>`;
  return { label: "Open print / PDF view", run: () => { const w = window.open(URL.createObjectURL(new Blob([html], { type: "text/html" })), "_blank"); if (!w) toast("Allow popups to open the print view."); } };
}

T("Indian GST Calculator", "business", "Add or remove GST at 3/5/12/18/28% with CGST+SGST vs IGST split and clear tax breakdown.", [
  FIELD.number("amount", "Base amount (₹)", 10000, { min: 0 }), FIELD.select("rate", "GST rate", "18", [["3", "3%"], ["5", "5%"], ["12", "12%"], ["18", "18%"], ["28", "28%"]]), FIELD.select("mode", "Mode", "add", [["add", "Add GST"], ["remove", "Remove GST (reverse)"]]), FIELD.select("type", "Supply type", "intra", [["intra", "Intra-state CGST+SGST"], ["inter", "Inter-state IGST"]])
], (v) => {
  const amt = num(v.amount), rate = num(v.rate, 18); const base = v.mode === "remove" ? amt / (1 + rate / 100) : amt; const tax = v.mode === "remove" ? amt - base : amt * rate / 100; const total = base + tax;
  const split = v.type === "intra" ? `CGST @ ${rate / 2}%: ${money(tax / 2)}\nSGST @ ${rate / 2}%: ${money(tax / 2)}` : `IGST @ ${rate}%: ${money(tax)}`;
  return `Base (ex-GST): ${money(base)}\n${split}\nTotal GST: ${money(tax)}\nTotal incl. GST: ${money(total)}`;
});

T("GST Tax Invoice & Bill Generator", "business", "Seller/buyer/GSTIN invoice with itemized HSN lines, tax split and print/PDF view.", [
  FIELD.text("seller", "Seller name", "Natwar Creative World"), FIELD.text("sellerGstin", "Seller GSTIN", ""), FIELD.text("buyer", "Buyer name", "ABC Dental Clinic"), FIELD.text("buyerGstin", "Buyer GSTIN (optional)", ""), FIELD.text("invNo", "Invoice no.", "CW-2026-001"), FIELD.date("invDate", "Invoice date", new Date().toISOString().slice(0, 10)), FIELD.textarea("items", "Items: description | qty | rate | HSN", "Logo design | 1 | 4999 | 9983\nReel editing | 4 | 999 | 9984", { rows: 5 }), FIELD.select("rate", "GST rate", "18", [["0", "0%"], ["5", "5%"], ["12", "12%"], ["18", "18%"], ["28", "28%"]]), FIELD.select("type", "Supply type", "intra", [["intra", "Intra-state"], ["inter", "Inter-state"]])
], (v) => {
  const items = parseItemLines(v.items); const subtotal = items.reduce((a, it) => a + it.qty * it.rate, 0); const rate = num(v.rate, 18); const tax = subtotal * rate / 100; const total = Math.round(subtotal + tax);
  const lines = [`GST TAX INVOICE ${v.invNo || ""}`, `Date: ${v.invDate || new Date().toISOString().slice(0, 10)}`, "", `Seller: ${v.seller}${v.sellerGstin ? " · GSTIN " + v.sellerGstin : ""}`, `Buyer: ${v.buyer}${v.buyerGstin ? " · GSTIN " + v.buyerGstin : ""}`, "", "Items (HSN | Qty × Rate = Amount):", ...items.map((it) => `- ${it.desc} (${it.hsn || "—"}) | ${it.qty} × ${money(it.rate)} = ${money(it.qty * it.rate)}`), "", `Taxable value: ${money(subtotal)}`, v.type === "intra" ? `CGST @ ${rate / 2}%: ${money(tax / 2)}\nSGST @ ${rate / 2}%: ${money(tax / 2)}` : `IGST @ ${rate}%: ${money(tax)}`, `Total: ${money(total)}`, `Amount in words: Rupees ${numberToIndianWords(total)} only`, "", "Payment: UPI/bank as mutually agreed. Thank you for your business."];
  const text = lines.join("\n");
  return { text, actions: [printableDoc(`Invoice ${v.invNo || ""}`, text), { label: "Download invoice .txt", run: () => downloadText(`invoice-${slugify(v.invNo || "bill")}.txt`, text) }] };
});

T("Professional Quotation & Estimate Maker", "business", "Itemized quote with discount, GST, validity and terms — print-ready for clients worldwide.", [
  FIELD.text("client", "Client", "ABC Dental Clinic"), FIELD.text("ref", "Quote ref", "CW-Q-2026-01"), FIELD.textarea("items", "Items: description | qty | rate", "Logo & brand kit | 1 | 4999\nReels pack (monthly) | 1 | 9999", { rows: 5 }), FIELD.number("discount", "Discount %", 0, { min: 0, max: 90 }), FIELD.select("gst", "GST %", "18", [["0", "0%"], ["5", "5%"], ["12", "12%"], ["18", "18%"], ["28", "28%"]]), FIELD.number("validDays", "Validity (days)", 15, { min: 1, max: 180 }), FIELD.text("terms", "Terms note", "50% advance to start. Revisions as per scope.")
], (v) => {
  const items = parseItemLines(v.items); const subtotal = items.reduce((a, it) => a + it.qty * it.rate, 0); const disc = subtotal * num(v.discount) / 100; const taxable = subtotal - disc; const tax = taxable * num(v.gst, 18) / 100; const total = Math.round(taxable + tax);
  const text = `QUOTATION ${v.ref || ""}\nFor: ${v.client}\nValid for ${v.validDays} days.\n\nItems:\n${items.map((it) => `- ${it.desc} | ${it.qty} × ${money(it.rate)} = ${money(it.qty * it.rate)}`).join("\n")}\n\nSubtotal: ${money(subtotal)}\nDiscount (${v.discount}%): −${money(disc)}\nGST (${v.gst}%): ${money(tax)}\nTotal: ${money(total)}\nAmount in words: Rupees ${numberToIndianWords(total)} only\n\nTerms: ${v.terms}`;
  return { text, actions: [printableDoc(`Quotation ${v.ref || ""}`, text)] };
});

T("Payment Receipt & Voucher Generator", "business", "Clean payment receipt with amount in words and signature/print view for your records.", [
  FIELD.text("from", "Received from", "ABC Dental Clinic"), FIELD.number("amount", "Amount received (₹)", 5000, { min: 0 }), FIELD.select("method", "Payment method", "UPI", [["UPI", "UPI"], ["Bank transfer", "Bank transfer"], ["Cash", "Cash"], ["Card", "Card"]]), FIELD.text("ref", "Reference / txn ID", ""), FIELD.date("date", "Date", new Date().toISOString().slice(0, 10)), FIELD.text("towards", "Towards", "Advance for logo and reels project")
], (v) => {
  const amt = num(v.amount); const text = `PAYMENT RECEIPT\n\nReceived from: ${v.from}\nAmount: ${money(amt)} (Rupees ${numberToIndianWords(amt)} only)\nMethod: ${v.method}${v.ref ? " · Ref " + v.ref : ""}\nDate: ${v.date || new Date().toISOString().slice(0, 10)}\nTowards: ${v.towards}\n\nFor Natwar Creative World\nSignature: ______________________`;
  return { text, actions: [printableDoc("Payment receipt", text)] };
});

T("Break-Even & Profit Margin Calculator", "business", "Units needed to cover fixed costs, plus margin/markup at your price — instant break-even readout.", [
  FIELD.number("fixed", "Fixed costs (₹/month)", 30000, { min: 0 }), FIELD.number("price", "Selling price per unit (₹)", 999, { min: 0 }), FIELD.number("variable", "Variable cost per unit (₹)", 350, { min: 0 }), FIELD.number("targetUnits", "Planned units/month", 80, { min: 0 })
], (v) => {
  const F = num(v.fixed), P = num(v.price), Vc = num(v.variable), contrib = P - Vc; const be = contrib > 0 ? F / contrib : Infinity;
  return `Contribution per unit: ${money(contrib)}\nBreak-even units: ${Number.isFinite(be) ? fmt(be, 1) : "never at this price (contribution ≤ 0)"}\nBreak-even sales: ${Number.isFinite(be) ? money(be * P) : "—"}\nAt ${int(num(v.targetUnits))} units: profit ${money(contrib * num(v.targetUnits) - F)}\nMargin at price: ${P ? fmt(contrib / P * 100, 1) : 0}% · Markup on variable cost: ${Vc ? fmt(contrib / Vc * 100, 1) : 0}%`;
});

T("Discount & Reverse Price Calculator", "business", "Stacked discounts, savings, and the pre-discount price from a final price.", [
  FIELD.select("mode", "Mode", "discount", [["discount", "I know original price"], ["reverse", "I know final price"]]), FIELD.number("price", "Original / final price (₹)", 1999, { min: 0 }), FIELD.text("discounts", "Discounts % (comma separated)", "10, 5"), FIELD.number("gst", "GST % to add after discount (optional)", 0, { min: 0, max: 28 })
], (v) => {
  const ds = String(v.discounts || "").split(",").map((x) => clamp(num(x), 0, 95)).filter((x) => x > 0);
  let price = num(v.price);
  if (v.mode === "discount") { let cur = price; const steps = ds.map((d) => { const before = cur; cur = cur * (1 - d / 100); return `−${d}%: ${money(before)} → ${money(cur)}`; }); const withGst = cur * (1 + num(v.gst) / 100); return `Original: ${money(price)}\n${steps.join("\n")}\nFinal after discounts: ${money(cur)}\nTotal saved: ${money(price - cur)} (${fmt((price - cur) / Math.max(1, price) * 100, 1)}%)${num(v.gst) ? `\nWith ${v.gst}% GST: ${money(withGst)}` : ""}`; }
  let original = price; ds.forEach((d) => { original = original / (1 - d / 100); });
  return `Final price: ${money(price)}\nDiscounts stacked: ${ds.join("%, ")}%\nOriginal price before discounts: ${money(original)}\nImplied saving: ${money(original - price)}`;
});

T("Indian CTC to In-Hand Salary Calculator", "business", "Estimate monthly take-home from CTC with EPF, professional tax and income-tax regime.", [
  FIELD.number("ctc", "Annual CTC (₹)", 600000, { min: 0 }), FIELD.number("basicPct", "Basic pay % of CTC", 40, { min: 10, max: 80 }), FIELD.number("epfPct", "Employee EPF % of basic", 12, { min: 0, max: 12, step: .5 }), FIELD.number("pt", "Professional tax (₹/month)", 200, { min: 0 }), FIELD.select("regime", "Tax regime (estimate)", "new", [["new", "New regime"], ["old", "Old regime (no deductions claimed)"]])
], (v) => {
  const ctc = num(v.ctc, 600000); const basic = ctc * clamp(num(v.basicPct, 40), 10, 80) / 100; const epfEmp = basic * clamp(num(v.epfPct, 12), 0, 12) / 100; const employerPf = epfEmp;
  const gross = ctc - employerPf; const monthlyGross = gross / 12;
  function taxOn(taxable) {
    let tax = 0;
    if (v.regime === "new") { const slabs = [[300000, 0], [600000, .05], [900000, .1], [1200000, .15], [1500000, .2], [Infinity, .3]]; let prev = 0; for (const [lim, rate] of slabs) { if (taxable <= prev) break; tax += (Math.min(taxable, lim) - prev) * rate; prev = lim; } if (taxable <= 700000 && tax <= 25000) tax = 0; }
    else { const slabs = [[250000, 0], [500000, .05], [1000000, .2], [Infinity, .3]]; let prev = 0; for (const [lim, rate] of slabs) { if (taxable <= prev) break; tax += (Math.min(taxable, lim) - prev) * rate; prev = lim; } if (taxable <= 500000) tax = Math.max(0, tax - 12500); }
    return tax * 1.04;
  }
  const taxable = Math.max(0, gross - (v.regime === "new" ? 75000 : 50000)); const incomeTax = taxOn(taxable);
  const monthlyTax = incomeTax / 12; const inHand = monthlyGross - epfEmp / 12 - monthlyTax - num(v.pt, 200);
  return `Annual CTC: ${money(ctc)}\nBasic pay (est.): ${money(basic)}/year · Employee EPF: ${money(epfEmp)}/year\nMonthly gross cash: ${money(monthlyGross)}\nIncome tax (est., ${v.regime} regime): ${money(incomeTax)}/year (${money(monthlyTax)}/month)\nProfessional tax: ${money(num(v.pt, 200))}/month\n\nEstimated monthly in-hand: ${money(Math.max(0, inHand))}\n\nEstimate only — actual slabs, deductions (80C/HRA), employer PF wage cap and state PT vary. Verify with payroll.`;
});

T("SIP & Mutual Fund Wealth Calculator", "business", "Future value of a monthly SIP with optional yearly step-up, total invested and estimated returns.", [
  FIELD.number("monthly", "Monthly SIP (₹)", 5000, { min: 0 }), FIELD.number("years", "Duration (years)", 10, { min: 1, max: 40 }), FIELD.number("ret", "Expected return % p.a.", 12, { min: 1, max: 30, step: .5 }), FIELD.number("stepup", "Yearly step-up %", 0, { min: 0, max: 30 })
], (v) => {
  const monthly0 = num(v.monthly, 5000); let corpus = 0, invested = 0; const r = num(v.ret, 12) / 1200; const rows = [];
  for (let y = 1; y <= Math.round(num(v.years, 10)); y++) { const m = monthly0 * Math.pow(1 + num(v.stepup) / 100, y - 1); for (let mo = 0; mo < 12; mo++) { corpus = (corpus + m) * (1 + r); invested += m; } rows.push(`Year ${y}: invested ${money(invested)} · value ${money(corpus)}`); }
  return `Total invested: ${money(invested)}\nEstimated value: ${money(corpus)}\nWealth gained: ${money(corpus - invested)} (${invested ? fmt((corpus - invested) / invested * 100, 1) : 0}%)\n\n${rows.join("\n")}\n\nReturns are assumed, not guaranteed.`;
});

T("Home / Business Loan EMI Calculator", "business", "Monthly EMI, total interest and amortization-style yearly summary for home or business loans.", [
  FIELD.number("principal", "Loan amount (₹)", 500000, { min: 0 }), FIELD.number("annualRate", "Annual interest %", 9.5, { min: 0, step: .1 }), FIELD.number("years", "Tenure (years)", 5, { min: .5, max: 30, step: .5 })
], (v) => {
  const P = num(v.principal), r = num(v.annualRate, 9.5) / 1200, n = Math.max(1, Math.round(num(v.years, 5) * 12));
  const emi = P && r ? P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : P / n; const total = emi * n;
  let bal = P; const yearly = []; for (let y = 1; y <= Math.ceil(n / 12); y++) { let principalPaid = 0; for (let m = 0; m < 12 && bal > 0; m++) { const interest = bal * r; const principalPart = Math.min(bal, emi - interest); bal -= principalPart; principalPaid += principalPart; } yearly.push(`Year ${y}: principal repaid ${money(principalPaid)} · balance ${money(Math.max(0, bal))}`); }
  return `Monthly EMI: ${money(emi)}\nTotal payable: ${money(total)}\nTotal interest: ${money(total - P)}\n\n${yearly.join("\n")}`;
});

T("FD & RD Maturity Calculator", "business", "Fixed and recurring deposit maturity with compounding estimates and total interest earned.", [
  FIELD.select("kind", "Deposit type", "FD", [["FD", "Fixed Deposit"], ["RD", "Recurring Deposit"]]), FIELD.number("principal", "FD principal / RD monthly (₹)", 100000, { min: 0 }), FIELD.number("rate", "Annual rate %", 6.5, { min: .5, max: 15, step: .1 }), FIELD.number("years", "Duration (years)", 3, { min: .25, max: 20, step: .25 })
], (v) => {
  const r = num(v.rate, 6.5) / 100, t = num(v.years, 3);
  if (v.kind === "RD") { const quarterly = Math.pow(1 + r / 4, t * 4); const monthly = num(v.principal); const maturity = monthly * ((Math.pow(1 + r / 12, t * 12) - 1) / (r / 12)) * (1 + r / 12); const invested = monthly * t * 12; return `Monthly RD: ${money(monthly)} for ${fmt(t, 2)} years @ ${v.rate}%\nInvested: ${money(invested)}\nEstimated maturity: ${money(maturity)}\nInterest earned: ${money(maturity - invested)}\n\n(Quarterly-compounded bank RDs will differ slightly.)`; }
  const maturity = num(v.principal) * Math.pow(1 + r / 4, t * 4);
  return `FD principal: ${money(num(v.principal))} for ${fmt(t, 2)} years @ ${v.rate}% (quarterly compounding)\nEstimated maturity: ${money(maturity)}\nInterest earned: ${money(maturity - num(v.principal))}`;
});

T("Freelance Hourly & Project Rate Calculator", "business", "Target income to a sustainable hourly, day and project rate — plus buffer for taxes and leave.", [
  FIELD.number("income", "Target monthly income (₹)", 80000, { min: 0 }), FIELD.number("days", "Working days/month", 22, { min: 1, max: 31 }), FIELD.number("billable", "Billable hours/day", 5, { min: .5, max: 16, step: .5 }), FIELD.number("expenses", "Monthly expenses (₹)", 18000, { min: 0 }), FIELD.number("buffer", "Buffer % (tax/leave)", 20, { min: 0, max: 80 })
], (v) => {
  const hours = Math.max(1, num(v.days, 22) * num(v.billable, 5)); const need = (num(v.income, 80000) + num(v.expenses, 18000)) * (1 + num(v.buffer, 20) / 100); const hourly = need / hours;
  return `Billable hours: ${fmt(hours, 0)}h/month\nRequired revenue: ${money(need)}\nSustainable hourly rate: ${money(hourly)}\nDay rate: ${money(hourly * num(v.billable, 5))}\n5h project: ${money(hourly * 5)} · 20h project: ${money(hourly * 20)}`;
});

T("ROI & ROAS Ad Spend Calculator", "business", "Return on ad spend, cost per lead, CTR and net profit — check campaign efficiency before scaling.", [
  FIELD.number("spend", "Ad spend (₹)", 10000, { min: 0 }), FIELD.number("revenue", "Revenue attributed (₹)", 42000, { min: 0 }), FIELD.number("clicks", "Clicks", 850, { min: 0 }), FIELD.number("impressions", "Impressions", 40000, { min: 0 }), FIELD.number("conversions", "Conversions", 42, { min: 0 }), FIELD.number("margin", "Gross margin %", 45, { min: 0, max: 100 })
], (v) => {
  const spend = num(v.spend), rev = num(v.revenue); const roas = spend ? rev / spend : 0; const profit = rev * num(v.margin, 45) / 100 - spend;
  return `ROAS: ${fmt(roas, 2)}×\nCTR: ${num(v.impressions) ? fmt(num(v.clicks) / num(v.impressions) * 100, 2) : 0}%\nCPC: ${num(v.clicks) ? money(spend / num(v.clicks)) : "—"}\nCost per conversion: ${num(v.conversions) ? money(spend / num(v.conversions)) : "—"}\nGross profit after spend: ${money(profit)}\nBreak-even ROAS at ${v.margin}% margin: ${num(v.margin) ? fmt(100 / num(v.margin), 2) : "—"}×`;
});

T("Indian Rupee Cash Denomination Counter", "business", "Note/coin counts to a cash total with amount in words for tallies and vouchers.", [
  FIELD.number("n2000", "₹2000 notes", 0, { min: 0 }), FIELD.number("n500", "₹500 notes", 10, { min: 0 }), FIELD.number("n200", "₹200 notes", 5, { min: 0 }), FIELD.number("n100", "₹100 notes", 8, { min: 0 }), FIELD.number("n50", "₹50 notes", 4, { min: 0 }), FIELD.number("n20", "₹20 notes", 6, { min: 0 }), FIELD.number("n10", "₹10 notes/coins", 12, { min: 0 }), FIELD.number("n5", "₹5 coins", 9, { min: 0 }), FIELD.number("n2", "₹2 coins", 4, { min: 0 }), FIELD.number("n1", "₹1 coins", 7, { min: 0 })
], (v) => {
  const denoms = [[2000, v.n2000], [500, v.n500], [200, v.n200], [100, v.n100], [50, v.n50], [20, v.n20], [10, v.n10], [5, v.n5], [2, v.n2], [1, v.n1]];
  const total = denoms.reduce((a, [d, c]) => a + d * num(c), 0);
  return `${denoms.map(([d, c]) => `₹${d} × ${int(num(c))} = ${money(d * num(c))}`).join("\n")}\n\nTotal cash: ${money(total)}\nAmount in words: Rupees ${numberToIndianWords(total)} only`;
});

T("Number to Indian Words Converter", "business", "Rupees in Lakhs/Crores words for invoices, cheques and vouchers — Indian numbering ready to paste.", [
  FIELD.number("amount", "Amount (₹)", 1250000, { min: 0 })
], (v) => `Amount: ${money(num(v.amount))}\nIn words: Rupees ${numberToIndianWords(num(v.amount))} only\n\nCheque line:\nRupees ${numberToIndianWords(num(v.amount))} Only`);

/* Embedded full app (hosted under /apps/) */
T("MarketPulse Pro", "business", "Live stock & crypto analyzer: candlestick charts, RSI/MACD/Bollinger signals, signal score, risk calculator, watchlist and news sentiment — in your browser.", [], () => ({
  html: `<iframe class="ncw-app-frame" src="/apps/marketpulse-pro/index.html?embed=1" title="MarketPulse Pro — live stock and crypto analyzer" loading="lazy" allow="clipboard-write"></iframe>`
}), { app: true, keywords: "stock market crypto bitcoin trading chart RSI MACD bollinger signal backtest risk calculator watchlist nifty sensex binance" });

/* ---------- Category 6: Image & Graphics Utilities (Tools 64–73) ---------- */
T("Image Format Converter", "image", "Convert JPG/PNG/WebP in-browser with quality control and flattening color for JPG.", [
  FIELD.file("image", "Image"), FIELD.select("format", "Output format", "image/webp", [["image/webp", "WebP"], ["image/jpeg", "JPG"], ["image/png", "PNG"]]), FIELD.range("quality", "Quality %", 85, { min: 5, max: 100 }), FIELD.color("bg", "Background for JPG flattening", "#FFFFFF")
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1400); const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; const ctx = c.getContext("2d");
  if (v.format === "image/jpeg") { ctx.fillStyle = v.bg; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(src, 0, 0); const blob = await new Promise((r) => c.toBlob(r, v.format, num(v.quality, 85) / 100));
  const ext = v.format === "image/jpeg" ? "jpg" : v.format.split("/")[1];
  return { text: `Converted to ${ext.toUpperCase()}: ${fmt(blob.size / 1024, 1)} KB · ${c.width}×${c.height}px`, html: `<canvas class="ncw-canvas" width="${c.width}" height="${c.height}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: `Download ${ext.toUpperCase()}`, run: () => downloadBlob(`image.${ext}`, blob) }] };
});

T("Image Compressor", "image", "Batch-style single image compression with live KB savings readout and instant download.", [
  FIELD.file("image", "Image"), FIELD.range("quality", "Quality %", 72, { min: 5, max: 100 }), FIELD.number("maxDim", "Max dimension px (0 = original)", 1600, { min: 0, max: 6000 }), FIELD.select("format", "Output", "image/webp", [["image/webp", "WebP (smallest)"], ["image/jpeg", "JPG"], ["image/png", "PNG (lossless)"]])
], async (v) => {
  const file = v.image?.[0] || v.image; const src = await imageCanvas(file instanceof File ? file : null, 1400); let c = src; const maxDim = Math.round(num(v.maxDim, 1600));
  if (maxDim > 0 && Math.max(src.width, src.height) > maxDim) { c = document.createElement("canvas"); const s = maxDim / Math.max(src.width, src.height); c.width = Math.round(src.width * s); c.height = Math.round(src.height * s); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); }
  const blob = await new Promise((r) => c.toBlob(r, v.format, num(v.quality, 72) / 100)); const original = file instanceof File ? file.size : 0; const saved = original ? Math.max(0, (1 - blob.size / original) * 100) : 0;
  const ext = v.format === "image/jpeg" ? "jpg" : v.format.split("/")[1];
  return { text: `Original: ${original ? fmt(original / 1024, 1) + " KB" : "demo canvas"}\nCompressed: ${fmt(blob.size / 1024, 1)} KB (${ext.toUpperCase()})\nSaved: ${original ? fmt(saved, 1) + "%" : "—"} · Dimensions ${c.width}×${c.height}px`, html: `<canvas class="ncw-canvas" width="${c.width}" height="${c.height}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download compressed image", run: () => downloadBlob(`compressed.${ext}`, blob) }] };
});

T("Image Rotator, Flipper & EXIF Stripper", "image", "Rotate/flip on canvas — exported pixels carry no EXIF/location metadata.", [
  FIELD.file("image", "Image"), FIELD.select("rotate", "Rotate", "0", [["0", "0°"], ["90", "90°"], ["180", "180°"], ["270", "270°"]]), FIELD.select("flip", "Flip", "none", [["none", "None"], ["h", "Horizontal"], ["v", "Vertical"]])
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1200); const rot = Number(v.rotate) % 360; const swap = rot === 90 || rot === 270;
  const c = document.createElement("canvas"); c.width = swap ? src.height : src.width; c.height = swap ? src.width : src.height; const ctx = c.getContext("2d");
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(rot * Math.PI / 180); ctx.scale(v.flip === "h" ? -1 : 1, v.flip === "v" ? -1 : 1); ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return { text: `Rotated ${rot}° · Flip ${v.flip} · Export ${c.width}×${c.height}px. Canvas export strips EXIF/GPS metadata by design.`, html: `<canvas class="ncw-canvas" width="${c.width}" height="${c.height}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download PNG", run: () => canvasDownload(c, "rotated-image.png") }] };
});

T("Photo Collage & Grid Maker", "image", "Combine 2–6 photos into a clean Instagram/showcase grid with spacing and background.", [
  FIELD.file("images", "Photos (up to 6)", "image/*", { multiple: true }), FIELD.select("cols", "Columns", "2", [["1", "1 column"], ["2", "2 columns"], ["3", "3 columns"]]), FIELD.number("gap", "Gap px", 12, { min: 0, max: 60 }), FIELD.color("bg", "Background", "#FFFFFF"), FIELD.select("ratio", "Cell ratio", "1:1", [["1:1", "Square"], ["4:3", "4:3"], ["16:9", "16:9"]])
], async (v) => {
  const files = (v.images?.length ? v.images : []).slice(0, 6);
  if (files.length < 2) throw new Error("Choose at least 2 photos for a collage.");
  const cols = clamp(Math.round(num(v.cols, 2)), 1, 3); const rows = Math.ceil(files.length / cols); const gap = Math.round(num(v.gap, 12)); const cw = 540, ch = v.ratio === "16:9" ? 304 : v.ratio === "4:3" ? 405 : 540;
  const c = document.createElement("canvas"); c.width = cols * cw + gap * (cols + 1); c.height = rows * ch + gap * (rows + 1); const ctx = c.getContext("2d"); ctx.fillStyle = v.bg; ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < files.length; i++) { const imgCanvas = await imageCanvas(files[i], 700); const col = i % cols, row = Math.floor(i / cols); const x = gap + col * (cw + gap), y = gap + row * (ch + gap); const s = Math.max(cw / imgCanvas.width, ch / imgCanvas.height); ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip(); ctx.drawImage(imgCanvas, x + (cw - imgCanvas.width * s) / 2, y + (ch - imgCanvas.height * s) / 2, imgCanvas.width * s, imgCanvas.height * s); ctx.restore(); }
  return { text: `Collage: ${files.length} photos · ${cols}×${rows} grid · ${c.width}×${c.height}px`, html: `<canvas class="ncw-canvas" width="${c.width}" height="${c.height}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download collage PNG", run: () => canvasDownload(c, "photo-collage.png") }] };
});

T("Image Splitter & Instagram Carousel Slicer", "image", "Split a wide image into 2, 3 or 4 seamless carousel slide photos for Instagram — no upload.", [
  FIELD.file("image", "Wide image"), FIELD.select("parts", "Slides", "3", [["2", "2 slides"], ["3", "3 slides"], ["4", "4 slides"]])
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1600); const parts = clamp(Math.round(num(v.parts, 3)), 2, 4); const sliceW = Math.floor(src.width / parts); const slices = [];
  for (let i = 0; i < parts; i++) { const c = document.createElement("canvas"); c.width = sliceW; c.height = src.height; c.getContext("2d").drawImage(src, i * sliceW, 0, sliceW, src.height, 0, 0, sliceW, src.height); slices.push(c); }
  const actions = slices.map((c, i) => ({ label: `Download slide ${i + 1}`, run: () => canvasDownload(c, `carousel-slide-${i + 1}.png`) }));
  return { text: `Split ${src.width}×${src.height}px into ${parts} slides of ${sliceW}px wide. Upload in order for a seamless panorama.`, html: `<canvas class="ncw-canvas" width="${slices[0].width}" height="${slices[0].height}" data-source-canvas></canvas>`, canvas: slices[0], actions };
});

T("Image Filter & Color Grading Studio", "image", "Exposure, contrast, saturation, warmth, vignette and preset grades with PNG export.", [
  FIELD.file("image", "Image"), FIELD.select("preset", "Preset", "custom", [["custom", "Custom sliders"], ["warm", "Warm film"], ["cool", "Cool clean"], ["mono", "Mono"], ["vivid", "Vivid"]]), FIELD.range("bright", "Brightness %", 0, { min: -50, max: 80 }), FIELD.range("contrast", "Contrast %", 0, { min: -50, max: 80 }), FIELD.range("saturate", "Saturation %", 0, { min: -100, max: 120 }), FIELD.range("warmth", "Warmth %", 0, { min: -60, max: 60 })
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1200); const c = document.createElement("canvas"); c.width = src.width; c.height = src.height; const ctx = c.getContext("2d", { willReadFrequently: true });
  const presets = { warm: { b: 106, c: 108, s: 112, w: 26 }, cool: { b: 104, c: 106, s: 96, w: -18 }, mono: { b: 102, c: 112, s: 0, w: 0 }, vivid: { b: 104, c: 114, s: 138, w: 6 } };
  const p = v.preset === "custom" ? { b: 100 + num(v.bright), c: 100 + num(v.contrast), s: 100 + num(v.saturate), w: num(v.warmth) } : presets[v.preset];
  ctx.filter = `brightness(${p.b}%) contrast(${p.c}%) saturate(${p.s}%) sepia(${p.w > 0 ? Math.min(70, p.w) : 0}%) hue-rotate(${p.w < 0 ? Math.abs(p.w) : 0}deg)`;
  ctx.drawImage(src, 0, 0); ctx.filter = "none";
  const grad = ctx.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * .35, c.width / 2, c.height / 2, Math.max(c.width, c.height) * .72); grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(1, "rgba(0,0,0,.28)"); ctx.fillStyle = grad; ctx.fillRect(0, 0, c.width, c.height);
  return { text: `Grade applied (${v.preset}). Vignette included. Export the PNG below.`, html: `<canvas class="ncw-canvas" width="${c.width}" height="${c.height}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download graded PNG", run: () => canvasDownload(c, "graded-image.png") }] };
});

T("Meme & Quote Card Maker", "image", "Top/bottom impact text or a styled quote card over your image or a brand gradient.", [
  FIELD.file("image", "Background image (optional)"), FIELD.text("top", "Top text", "WHEN THE REEL FINALLY"), FIELD.text("bottom", "Bottom text", "HITS 100K VIEWS"), FIELD.select("style", "Style", "meme", [["meme", "Classic meme"], ["quote", "Creator quote card"]])
], async (v) => {
  const W = 1080, H = 1080, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  if (v.image instanceof File) { const src = await imageCanvas(v.image, 1200); const s = Math.max(W / src.width, H / src.height); x.drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s); }
  else { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#1E78FF"); g.addColorStop(.55, "#6C3CE9"); g.addColorStop(1, "#D41EE8"); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  const wrap = (text, size) => { const words = String(text || "").toUpperCase().split(/\s+/); const lines = []; let cur = ""; x.font = `800 ${size}px Sora, sans-serif`; words.forEach((w) => { const test = cur ? cur + " " + w : w; if (x.measureText(test).width > W * .88 && cur) { lines.push(cur); cur = w; } else cur = test; }); if (cur) lines.push(cur); return lines; };
  x.textAlign = "center";
  if (v.style === "quote") { x.fillStyle = "rgba(7,10,20,.55)"; x.fillRect(0, 0, W, H); x.fillStyle = "#fff"; x.font = "800 150px Fraunces, Georgia, serif"; x.fillText("“", W / 2, 300); wrap(v.top + " " + v.bottom, 64).forEach((l, i) => { x.font = "600 64px Fraunces, Georgia, serif"; x.fillText(l, W / 2, 430 + i * 84); }); x.font = "500 34px Sora"; x.fillText("— Natwar Creative World", W / 2, 900); }
  else { x.lineWidth = 10; x.strokeStyle = "#000"; x.fillStyle = "#fff"; wrap(v.top, 92).forEach((l, i) => { x.font = "800 92px Sora, sans-serif"; x.strokeText(l, W / 2, 120 + i * 102); x.fillText(l, W / 2, 120 + i * 102); }); const bl = wrap(v.bottom, 92); bl.forEach((l, i) => { x.font = "800 92px Sora, sans-serif"; const y = H - 60 - (bl.length - 1 - i) * 102; x.strokeText(l, W / 2, y); x.fillText(l, W / 2, y); }); }
  return { text: "Meme/quote card rendered at 1080×1080.", html: `<canvas class="ncw-canvas" width="1080" height="1080" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download card PNG", run: () => canvasDownload(c, "meme-card.png") }] };
});

T("Passport Size Photo Sheet Maker", "image", "Crop a portrait onto 4×6 or A4 print sheets with cut guides and passport-size presets.", [
  FIELD.file("image", "Portrait photo"), FIELD.select("sheet", "Sheet size", "4x6", [["4x6", "4×6 inch sheet"], ["A4", "A4 sheet"]]), FIELD.select("size", "Photo size", "51x51", [["51x51", "51×51 mm"], ["35x45", "35×45 mm (common IN passport)"]])
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 900);
  const [pw, ph] = v.size.split("x").map(Number); const isA4 = v.sheet === "A4";
  const sheetW = Math.round((isA4 ? 210 : 152) / 25.4 * 300), sheetH = Math.round((isA4 ? 297 : 102) / 25.4 * 300); const dpi = 300; const cellW = Math.round(pw / 25.4 * dpi), cellH = Math.round(ph / 25.4 * dpi); const gap = 24;
  const cols = Math.floor((sheetW - gap) / (cellW + gap)), rows = Math.floor((sheetH - gap) / (cellH + gap));
  const c = document.createElement("canvas"); c.width = sheetW; c.height = sheetH; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, sheetW, sheetH);
  const s = Math.max(cellW / src.width, cellH / src.height); const dw = src.width * s, dh = src.height * s;
  for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) { const px = gap + col * (cellW + gap), py = gap + r * (cellH + gap); x.save(); x.beginPath(); x.rect(px, py, cellW, cellH); x.clip(); x.drawImage(src, px + (cellW - dw) / 2, py + (cellH - dh) / 2, dw, dh); x.restore(); x.strokeStyle = "#cbd5e1"; x.setLineDash([8, 6]); x.strokeRect(px, py, cellW, cellH); x.setLineDash([]); }
  return { text: `Sheet: ${v.sheet} · Photo ${v.size}mm · ${cols * rows} photos with cut guides. Print at 100% scale, no fit-to-page.`, html: `<canvas class="ncw-canvas" width="${sheetW}" height="${sheetH}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download print sheet PNG", run: () => canvasDownload(c, "passport-photo-sheet.png") }] };
});

T("Image Pixelate & Privacy Blur Brush Tool", "image", "Drag over faces, numbers or plates to pixelate/blur them before sharing. Then export.", [
  FIELD.file("image", "Image"), FIELD.range("brush", "Brush size px", 56, { min: 12, max: 180 }), FIELD.select("mode", "Privacy mode", "pixelate", [["pixelate", "Pixelate"], ["blur", "Blur"]])
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1100);
  return { text: "Drag directly on the image to redact areas, then download. Works with mouse or touch.", html: `<canvas class="ncw-canvas ncw-brush-canvas" width="${src.width}" height="${src.height}" data-source-canvas data-brush-canvas style="touch-action:none;cursor:crosshair"></canvas>`, canvas: src, actions: [{ label: "Download redacted PNG", run: (vals, ctx) => { const cvs = $("[data-brush-canvas]", ctx.outputEl) || $("[data-source-canvas]", ctx.outputEl); if (cvs) canvasDownload(cvs, "redacted-image.png"); } }] };
}, { mount(root, ctx) {
  let drawing = false;
  const apply = (e) => { const cvs = e.target.closest?.("[data-brush-canvas]"); if (!cvs) return; const rect = cvs.getBoundingClientRect(); const x = (e.clientX - rect.left) / rect.width * cvs.width, y = (e.clientY - rect.top) / rect.height * cvs.height; const size = clamp(num(ctx.values().brush, 56), 12, 220); const mode = ctx.values().mode; const g = cvs.getContext("2d"); g.save(); g.beginPath(); g.arc(x, y, size / 2, 0, Math.PI * 2); g.clip();
    if (mode === "blur") { g.filter = "blur(14px)"; g.drawImage(cvs, 0, 0); g.filter = "none"; }
    else { const cell = Math.max(6, Math.round(size / 5)); const tmp = document.createElement("canvas"); tmp.width = Math.max(1, Math.round(size / cell)); tmp.height = tmp.width; tmp.getContext("2d").drawImage(cvs, x - size / 2, y - size / 2, size, size, 0, 0, tmp.width, tmp.height); g.imageSmoothingEnabled = false; g.drawImage(tmp, x - size / 2, y - size / 2, size, size); g.imageSmoothingEnabled = true; }
    g.restore(); };
  root.addEventListener("pointerdown", (e) => { if (e.target.closest?.("[data-brush-canvas]")) { drawing = true; e.target.setPointerCapture?.(e.pointerId); apply(e); } });
  root.addEventListener("pointermove", (e) => { if (drawing) apply(e); });
  root.addEventListener("pointerup", () => { drawing = false; });
  root.addEventListener("pointercancel", () => { drawing = false; });
} });

T("SVG to PNG High-Resolution Exporter", "image", "Render any SVG code or .svg file at 1×–4× (or exact px) and download PNG.", [
  FIELD.textarea("svg", "SVG code (or upload below)", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160"><rect width="240" height="160" rx="18" fill="#6C3CE9"/><circle cx="120" cy="80" r="42" fill="#fff"/></svg>', { rows: 6 }), FIELD.file("file", "Or upload .svg file", ".svg"), FIELD.number("width", "Output width px", 1024, { min: 16, max: 8000 }), FIELD.color("bg", "Background (optional, for PNG)", "#FFFFFF")
], async (v) => {
  let svg = String(v.svg || "").trim();
  if (v.file instanceof File) svg = (await v.file.text()).trim();
  if (!svg.startsWith("<svg")) throw new Error("Paste SVG markup or upload an .svg file.");
  const vb = svg.match(/viewBox="([\d.\s-]+)"/)?.[1].split(/\s+/).map(Number); const ratio = vb && vb[2] && vb[3] ? vb[3] / vb[2] : .66;
  const W = clamp(Math.round(num(v.width, 1024)), 16, 8000), H = Math.max(1, Math.round(W * ratio));
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
  const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); ctx.fillStyle = v.bg; ctx.fillRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H); URL.revokeObjectURL(url);
  return { text: `Rendered SVG at ${W}×${H}px.`, html: `<canvas class="ncw-canvas" width="${W}" height="${H}" data-source-canvas></canvas>`, canvas: c, actions: [{ label: "Download PNG", run: () => canvasDownload(c, "svg-export.png") }] };
});

/* ---------- Category 7: PDF & Document Tools (Tools 74–81) ---------- */
function pdfEscapeText(s) { return String(s || "").replace(/[^\x20-\x7E₹]/g, (c) => c === "₹" ? "Rs." : "?").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)"); }
function makeTextPdfBlob(title, lines) {
  const wrap = (s, n = 92) => { const words = String(s).split(/\s+/); const out = []; let cur = ""; words.forEach((w) => { if ((cur + " " + w).trim().length > n && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }); if (cur) out.push(cur); return out; };
  const plain = [title, "", ...lines.flatMap((l) => wrap(l))];
  const enc = new TextEncoder(); const chunks = []; let offset = 0; const objects = [];
  const push = (txt) => { const b = typeof txt === "string" ? enc.encode(txt) : txt; chunks.push(b); offset += b.length; };
  const obj = (num, body) => { objects[num] = body; }; // body: string | Uint8Array
  const header = "%PDF-1.4\n";
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const pageNums = [];
  const contentNums = [];
  const allLines = plain;
  for (let p = 0; p < Math.ceil(allLines.length / 46); p++) { pageNums.push(5 + p * 2); contentNums.push(6 + p * 2); }
  obj(2, `<< /Type /Pages /Kids [${pageNums.map((n) => n + " 0 R").join(" ")}] /Count ${pageNums.length} >>`);
  obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  pageNums.forEach((pn, i) => {
    obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pn + 1} 0 R >>`);
    const pageLines = allLines.slice(i * 46, (i + 1) * 46);
    const stream = `BT /F2 16 Tf 50 800 Td (${pdfEscapeText(pageLines[0] || "")}) Tj ET\n` + pageLines.slice(1).map((l, li) => `BT /F1 11 Tf 50 ${772 - li * 15} Td (${pdfEscapeText(l)}) Tj ET`).join("\n");
    obj(pn + 1, { stream });
  });
  push(header); const offsets = [0];
  const maxObj = Math.max(...Object.keys(objects).map(Number));
  for (let n = 1; n <= maxObj; n++) { offsets[n] = offset; const body = objects[n]; push(`${n} 0 obj\n`); if (typeof body === "string") push(body + "\nendobj\n"); else { const s = enc.encode(body.stream); push(`<< /Length ${s.length} >>\nstream\n`); push(s); push("\nendstream\nendobj\n"); } }
  const xrefPos = offset; let xref = `xref\n0 ${maxObj + 1}\n0000000000 65535 f \n`; for (let n = 1; n <= maxObj; n++) xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(xref + `trailer\n<< /Size ${maxObj + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}
function makeImagesPdfBlob(dataUrls, landscape) {
  const enc = new TextEncoder(); const chunks = []; let offset = 0; const objects = {};
  const push = (txt) => { const b = typeof txt === "string" ? enc.encode(txt) : txt; chunks.push(b); offset += b.length; };
  const pageW = landscape ? 842 : 595, pageH = landscape ? 595 : 842, margin = 36;
  const pageNums = dataUrls.map((_, i) => 3 + i * 3), contentNums = pageNums.map((n) => n + 1), imageNums = pageNums.map((n) => n + 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageNums.map((n) => n + " 0 R").join(" ")}] /Count ${pageNums.length} >>`;
  dataUrls.forEach((url, i) => {
    const b64 = url.split(",")[1] || ""; const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    // Read JPEG dimensions from SOF marker.
    let iw = 100, ih = 100; for (let k = 0; k < bytes.length - 9; k++) { if (bytes[k] === 0xff && (bytes[k + 1] === 0xc0 || bytes[k + 1] === 0xc2)) { ih = (bytes[k + 5] << 8) | bytes[k + 6]; iw = (bytes[k + 7] << 8) | bytes[k + 8]; break; } }
    const availW = pageW - margin * 2, availH = pageH - margin * 2; const s = Math.min(availW / iw, availH / ih); const w = iw * s, h = ih * s; const x = margin + (availW - w) / 2, y = margin + (availH - h) / 2;
    objects[pageNums[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im${i} ${imageNums[i]} 0 R >> >> /Contents ${contentNums[i]} 0 R >>`;
    objects[contentNums[i]] = { stream: `q ${fmt(w, 2)} 0 0 ${fmt(h, 2)} ${fmt(x, 2)} ${fmt(y, 2)} cm /Im${i} Do Q` };
    objects[imageNums[i]] = { dict: `<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`, bytes };
  });
  push("%PDF-1.4\n"); const offsets = [0]; const maxObj = Math.max(...Object.keys(objects).map(Number));
  for (let n = 1; n <= maxObj; n++) { offsets[n] = offset; const body = objects[n]; push(`${n} 0 obj\n`); if (typeof body === "string") push(body + "\nendobj\n"); else if (body.bytes) { push(body.dict + "\nstream\n"); push(body.bytes); push("\nendstream\nendobj\n"); } else { const s = enc.encode(body.stream); push(`<< /Length ${s.length} >>\nstream\n`); push(s); push("\nendstream\nendobj\n"); } }
  const xrefPos = offset; let xref = `xref\n0 ${maxObj + 1}\n0000000000 65535 f \n`; for (let n = 1; n <= maxObj; n++) xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(xref + `trailer\n<< /Size ${maxObj + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}
function beep(freq = 880, ms = 90, vol = 0.08) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ctx = window.__ncwAudio || (window.__ncwAudio = new AC()); const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq; o.type = "sine"; g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + ms / 1000); }

T("Images to Multi-Page PDF Converter", "pdf", "Combine JPG/PNG images into a clean A4/Letter PDF — generated locally, no upload.", [
  FIELD.file("images", "Images (JPG/PNG)", "image/*", { multiple: true }), FIELD.select("paper", "Page", "A4P", [["A4P", "A4 portrait"], ["A4L", "A4 landscape"], ["LP", "Letter portrait"]]), FIELD.number("margin", "Margin px (display)", 36, { min: 0, max: 120 })
], async (v) => {
  const files = (v.images?.length ? v.images : []).slice(0, 20); if (!files.length) throw new Error("Choose at least one image to build the PDF.");
  const dataUrls = [];
  for (const f of files) { const c = await imageCanvas(f, 1600); dataUrls.push(c.toDataURL("image/jpeg", .88)); }
  const landscape = v.paper === "A4L"; const blob = makeImagesPdfBlob(dataUrls, landscape);
  return { text: `PDF created: ${files.length} page(s), ${v.paper === "A4L" ? "A4 landscape" : "A4 portrait"}, ${fmt(blob.size / 1024, 1)} KB. Pure client-side generation.`, actions: [{ label: "Download PDF", run: () => downloadBlob(`images-${v.paper.toLowerCase()}.pdf`, blob) }] };
});

T("Text & Markdown to Clean PDF Exporter", "pdf", "Notes/articles to a styled, downloadable PDF (headings and lists preserved).", [
  FIELD.textarea("text", "Text or Markdown", "# Weekly Reel Plan\n\n- Hook demos on Monday\n- Client reels on Wednesday\n- Review metrics on Friday\n\nKeep captions large and exports at 1080x1920.", { rows: 9 }), FIELD.text("title", "Document title", "Natwar Creative World Notes")
], (v) => {
  const lines = String(v.text || "").split("\n").map((l) => l.replace(/^#+\s*/, "").replace(/\*\*/g, "").replace(/^[-*]\s*/, "- ").trim());
  const blob = makeTextPdfBlob(v.title || "Document", lines.filter((l) => l !== ""));
  return { text: lines.join("\n"), actions: [{ label: "Download PDF", run: () => downloadBlob(`${slugify(v.title || "document")}.pdf`, blob) }] };
});

T("Print Booklet & Paper Weight Calculator", "pdf", "Page imposition sheets and paper weight for booklets, brochures and catalogues.", [
  FIELD.number("pages", "Total pages", 32, { min: 1 }), FIELD.select("paper", "Paper size", "A4", [["A4", "A4"], ["A5", "A5"], ["Letter", "US Letter"]]), FIELD.number("gsm", "Paper GSM", 80, { min: 40, max: 400 }), FIELD.number("copies", "Copies", 100, { min: 1 })
], (v) => {
  const areas = { A4: .06237, A5: .03118, Letter: .06032 }; const pages = Math.max(1, Math.round(num(v.pages, 32))); const sheetsPerCopy = Math.ceil(pages / 4);
  const weightPerSheetKg = (areas[v.paper] || areas.A4) * 2 * num(v.gsm, 80) / 1000; // a physical sheet has 2 pages of the named size? A4 sheet area .06237 m²
  const totalKg = weightPerSheetKg * sheetsPerCopy * num(v.copies, 100);
  return `Pages per physical sheet (booklet imposition): 4\nSheets per copy: ${sheetsPerCopy}\nCopies: ${int(num(v.copies, 100))}\nTotal sheets: ${int(sheetsPerCopy * num(v.copies, 100))}\nPaper: ${v.paper} ${v.gsm} GSM\nEstimated paper weight: ${fmt(totalKg, 2)} kg\n\nPrint tip: pad page count to a multiple of 4 and confirm bleed (3mm) with your printer.`;
});

T("Digital Signature Pad", "pdf", "Draw a smooth signature with mouse/touch and export a transparent PNG.", [
  FIELD.color("ink", "Ink color", "#0B1021"), FIELD.range("width", "Stroke width", 3, { min: 1, max: 10 })
], () => ({
  text: "Draw on the pad, then Download signature PNG (transparent background).",
  html: `<canvas class="ncw-sig-canvas" width="920" height="320" data-sig-canvas style="touch-action:none;cursor:crosshair;width:100%;height:auto;border:1px dashed var(--border-strong);border-radius:12px;background:transparent"></canvas>`,
  actions: [
    { label: "Clear signature", run: (vals, ctx) => { const c = $("[data-sig-canvas]", ctx.outputEl); if (c) c.getContext("2d").clearRect(0, 0, c.width, c.height); } },
    { label: "Download signature PNG", run: (vals, ctx) => { const c = $("[data-sig-canvas]", ctx.outputEl); if (c) canvasDownload(c, "signature.png"); } }
  ]
}), { mount(root, ctx) {
  let drawing = false, last = null;
  const pos = (e, cvs) => { const r = cvs.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cvs.width, y: (e.clientY - r.top) / r.height * cvs.height }; };
  root.addEventListener("pointerdown", (e) => { const cvs = e.target.closest?.("[data-sig-canvas]"); if (!cvs) return; drawing = true; cvs.setPointerCapture?.(e.pointerId); last = pos(e, cvs); const g = cvs.getContext("2d"); g.strokeStyle = ctx.values().ink || "#0B1021"; g.lineWidth = num(ctx.values().width, 3); g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(last.x + .1, last.y + .1); g.stroke(); });
  root.addEventListener("pointermove", (e) => { if (!drawing) return; const cvs = $("[data-sig-canvas]", ctx.outputEl); if (!cvs || !last) return; const p = pos(e, cvs); const g = cvs.getContext("2d"); g.strokeStyle = ctx.values().ink || "#0B1021"; g.lineWidth = num(ctx.values().width, 3); g.beginPath(); g.moveTo(last.x, last.y); g.quadraticCurveTo(last.x, last.y, (last.x + p.x) / 2, (last.y + p.y) / 2); g.lineTo(p.x, p.y); g.stroke(); last = p; });
  const end = () => { drawing = false; last = null; }; root.addEventListener("pointerup", end); root.addEventListener("pointercancel", end);
} });

T("Printable Weekly Content Planner Generator", "pdf", "A customizable Mon–Sun creator/business planner as Markdown and print view.", [
  FIELD.date("weekStart", "Week starting (Monday)", new Date().toISOString().slice(0, 10)), FIELD.textarea("topics", "Topics (one per day, comma separated)", "Hook demo, Clinic reel, Before-after, Offer post, Behind scenes, Testimonial, Review metrics", { rows: 3 }), FIELD.text("focus", "Week focus", "Dental implant enquiries")
], (v) => {
  const start = new Date((v.weekStart || new Date().toISOString().slice(0, 10)) + "T00:00:00"); const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const topics = String(v.topics || "").split(",").map((x) => x.trim()).filter(Boolean);
  const rows = days.map((d, i) => { const dt = new Date(start); dt.setDate(dt.getDate() + i); return `| ${d} ${dt.toISOString().slice(5, 10)} | ${topics[i] || "—"} | [ ] Script | [ ] Shoot | [ ] Post |`; });
  const md = `# Weekly Content Plan — ${v.focus || "This week"}\nWeek of ${start.toDateString()}\n\n| Day | Topic | Script | Shoot | Post |\n|---|---|---|---|---|\n${rows.join("\n")}\n\nDaily non-negotiables:\n- Reply to comments/DMs within the first hour\n- Save one raw take + one learning\n- Check loudness/captions before export`;
  return { text: md, actions: [printableDoc("Weekly content planner", md), { label: "Download planner .md", run: () => downloadText("weekly-planner.md", md) }] };
});

T("NDA & Freelance Contract Clause Generator", "pdf", "Basic NDA/service-agreement template with parties, purpose, term and payment clauses.", [
  FIELD.text("partyA", "Party A (you/studio)", "Natwar Creative World"), FIELD.text("partyB", "Party B (client)", "ABC Dental Clinic"), FIELD.text("purpose", "Purpose / project", "Logo design and monthly reels production"), FIELD.number("termYears", "Confidentiality term (years)", 2, { min: 1, max: 10 }), FIELD.text("city", "Governing city/state", "Hisar, Haryana")
], (v) => {
  const out = `MUTUAL NON-DISCLOSURE & SERVICE TERMS (template — get legal review for your situation)\n\nParties\n- ${v.partyA}\n- ${v.partyB}\n\nPurpose: ${v.purpose}\nConfidentiality term: ${v.termYears} year(s) from disclosure. Governing place: ${v.city}.\n\nClauses\n1) Confidential Information means non-public business, creative and pricing information shared for the purpose above.\n2) Each party will use it only for the purpose and protect it with reasonable care.\n3) Exclusions: public domain, prior knowledge, lawful third-party receipt, court/order requirement.\n4) No licence to IP is granted by disclosure. Ownership of final deliverables transfers on full payment, unless otherwise agreed.\n5) Fees, deliverables and revision rounds will be recorded in a written quote/brief before work starts.\n6) Either party may end the engagement in writing; fees for completed work remain payable.\n7) This template is operational guidance, not legal advice. Both parties should review and sign before use.\n\nSignatures:\n${v.partyA}: __________________ Date: _______\n${v.partyB}: __________________ Date: _______`;
  return { text: out, actions: [printableDoc("NDA & service terms (template)", out), { label: "Download template .txt", run: () => downloadText("nda-template.txt", out) }] };
});

T("Invoice & Order CSV Batch Report Generator", "pdf", "Turn tabular line items into a cleaned CSV and totals summary report for invoices and orders.", [
  FIELD.select("sep", "Input separator", ",", [["comma", "Comma (CSV)"], ["tab", "Tab / pasted spreadsheet"], ["pipe", "Pipe |"]]), FIELD.textarea("rows", "Rows: name, qty, rate (header optional)", "item,qty,rate\nLogo design,1,4999\nReel editing,4,999\nThumbnail,2,499", { rows: 6 })
], (v) => {
  const sep = v.sep === "tab" ? "\t" : v.sep === "pipe" ? "|" : ",";
  const parsed = String(v.rows || "").split("\n").map((l) => l.split(sep).map((c) => c.trim())).filter((r) => r.length);
  const hasHeader = parsed[0] && isNaN(Number(parsed[0][parsed[0].length - 1])); const header = hasHeader ? parsed[0] : ["item", "qty", "rate"]; const body = hasHeader ? parsed.slice(1) : parsed;
  const rows = body.map((r) => { const qty = num(r[1], 1); const rate = num(r[2], 0); return { name: r[0] || "Item", qty, rate, total: qty * rate }; });
  const grand = rows.reduce((a, r) => a + r.total, 0);
  const csv = toCsv([[...header, "amount"], ...rows.map((r) => [r.name, r.qty, r.rate, r.total])]);
  return { text: `Rows: ${rows.length}\nGrand total: ${money(grand)}\n\n${rows.map((r) => `${r.name} — ${r.qty} × ${money(r.rate)} = ${money(r.total)}`).join("\n")}`, actions: [{ label: "Download cleaned CSV", run: () => downloadText("batch-report.csv", csv, "text/csv;charset=utf-8") }] };
});

T("QR Wi-Fi & vCard Contact Card Generator", "pdf", "Scannable Wi-Fi login QR or downloadable .vcf digital contact card with QR.", [
  FIELD.select("type", "Card type", "wifi", [["wifi", "Wi-Fi QR"], ["vcard", "vCard + QR"]]), FIELD.text("ssid", "Wi-Fi SSID", "CreativeWorld"), FIELD.text("pass", "Wi-Fi password", ""), FIELD.text("vName", "Contact name", "Natwar Rathore"), FIELD.text("vPhone", "Phone", "+919241111191"), FIELD.text("vEmail", "Email", "nsrrocks@gmail.com"), FIELD.text("vOrg", "Organization", "Natwar Creative World")
], async (v) => {
  const isWifi = v.type === "wifi"; const payload = isWifi ? `WIFI:T:WPA;S:${v.ssid || ""};P:${v.pass || ""};;` : `BEGIN:VCARD\nVERSION:3.0\nFN:${v.vName || ""}\nORG:${v.vOrg || ""}\nTEL:${v.vPhone || ""}\nEMAIL:${v.vEmail || ""}\nEND:VCARD`;
  const qr = await makeQrCanvas(payload);
  const actions = [{ label: "Download QR PNG", run: () => canvasDownload(qr.canvas, `${v.type}-qr.png`) }];
  if (!isWifi) actions.push({ label: "Download .vcf contact", run: () => downloadText("contact.vcf", payload + "\n", "text/vcard;charset=utf-8") });
  return { text: payload, html: `<canvas class="ncw-canvas ncw-canvas--small" width="768" height="768" data-source-canvas></canvas>`, canvas: qr.canvas, actions };
});

/* ---------- Category 8: Text, Writing & Hinglish (Tools 82–91) ---------- */
T("Word, Character & Sentence Counter", "text", "Live counts with character-limit bars for X, Instagram, YouTube and LinkedIn.", [
  FIELD.textarea("text", "Text", "Your next reel starts with a hook your viewer can feel in two seconds. Captions carry the message on mute, and one clear CTA turns attention into action.", { rows: 9 })
], (v) => {
  const t = String(v.text || ""); const words = (t.match(/[\p{L}\p{N}']+/gu) || []).length; const chars = t.length; const noSpaces = t.replace(/\s/g, "").length;
  const sentences = (t.match(/[.!?]+/g) || []).length; const paras = t.split(/\n\s*\n/).filter((x) => x.trim()).length;
  const bar = (label, lim) => { const pct = Math.min(100, chars / lim * 100); return { label, lim, pct }; };
  const bars = [bar("X post", 280), bar("Instagram bio", 150), bar("Instagram caption", 2200), bar("LinkedIn post", 3000), bar("YouTube description", 5000)];
  const html = `<div class="ncw-limit-bars">${bars.map((b) => `<div class="ncw-limit-row"><span>${b.label}</span><div class="ncw-limit-track"><i style="width:${b.pct}%"></i></div><b>${int(chars)}/${b.lim}</b></div>`).join("")}</div>`;
  return { html, text: `Words: ${int(words)}\nCharacters: ${int(chars)} (no spaces: ${int(noSpaces)})\nSentences: ${int(sentences)} · Paragraphs: ${int(paras)}\nReading: ${fmt(words / 220, 1)} min · Speaking: ${fmt(words / 130, 1)} min` };
});

T("Case Converter & Text Cleaner", "text", "UPPER/lower/Title/Sentence/camelCase/snake_case plus spacing and line cleanup.", [
  FIELD.textarea("text", "Text", "  hello   creative WORLD from hisar  \n\nthis is a messy line  ", { rows: 6 })
], (v) => {
  const raw = String(v.text || ""); const words = raw.toLowerCase().replace(/[^a-z0-9]+/gi, " ").trim().split(/\s+/).filter(Boolean);
  const title = words.map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  const cleaned = raw.split("\n").map((x) => x.trim().replace(/\s+/g, " ")).filter(Boolean).join("\n");
  const sentence = raw.trim().replace(/\s+/g, " "); const sentenceCase = sentence.charAt(0).toUpperCase() + sentence.slice(1).toLowerCase();
  return `UPPERCASE:\n${raw.toUpperCase()}\n\nlowercase:\n${raw.toLowerCase()}\n\nTitle Case:\n${title}\n\nSentence case:\n${sentenceCase}\n\ncamelCase:\n${words.map((w, i) => i ? w[0].toUpperCase() + w.slice(1) : w).join("")}\n\nsnake_case:\n${words.join("_")}\n\nkebab-case:\n${words.join("-")}\n\nCleaned lines:\n${cleaned}`;
});

T("Find, Replace & Duplicate Line Remover", "text", "Batch find/replace with line dedupe, sort, trim, prefix and suffix operations.", [
  FIELD.textarea("text", "Text", "reel hook\nreel hook\ncaption fix\nreel hook\ncta", { rows: 7 }), FIELD.text("find", "Find text", "reel"), FIELD.text("replace", "Replace with", "short"), FIELD.check("dedupe", "Remove duplicate lines", true), FIELD.check("sort", "Sort lines A–Z", false), FIELD.check("trim", "Trim lines & drop blanks", true), FIELD.text("prefix", "Prefix each line", ""), FIELD.text("suffix", "Suffix each line", "")
], (v) => {
  let lines = String(v.text || "").split("\n");
  if (v.find) lines = lines.map((l) => l.split(String(v.find)).join(String(v.replace || "")));
  if (v.trim) lines = lines.map((l) => l.trim()).filter(Boolean);
  if (v.dedupe) lines = [...new Set(lines)];
  if (v.sort) lines = [...lines].sort((a, b) => a.localeCompare(b));
  if (v.prefix || v.suffix) lines = lines.map((l) => `${v.prefix || ""}${l}${v.suffix || ""}`);
  return lines.join("\n");
});

T("Dummy Text & Indian Business Copy Generator", "text", "Paragraphs, lists or realistic Hinglish business dummy copy for mockups.", [
  FIELD.select("type", "Content type", "hinglish", [["hinglish", "Hinglish business copy"], ["filler", "Neutral filler text"], ["list", "Bullet list copy"]]), FIELD.number("count", "Paragraphs / items", 3, { min: 1, max: 20 })
], (v) => {
  const count = clamp(Math.round(num(v.count, 3)), 1, 20); const rand = seededRandom(Date.now() % 100000);
  if (v.type === "list") return Array.from({ length: count * 2 }, (_, i) => `• ${["Hook in first 2 seconds", "Captions in Hindi/English", "Result before process", "One clear CTA", "Clean export settings"][Math.floor(rand() * 5)]} — point ${i + 1}`).join("\n");
  if (v.type === "hinglish") { const banks = ["Namaste, hum aapke brand ke liye clear design aur video banate hain. Pehle result dikhao, phir process samjhao — audience turant connect karti hai.", "Sirf ad chalana kaafi nahi hota. Sahi hook, saaf captions aur ek strong CTA hi enquiry laata hai.", "Hisar se worldwide: hum Hindi aur English dono mein content banate hain taaki aapka message har customer tak pahunche."]; return Array.from({ length: count }, () => banks[Math.floor(rand() * banks.length)]).join("\n\n"); }
  const words = "studio brief frame cut grade sound hook caption brand motion edit launch client reel film story light colour detail craft timeline export".split(" ");
  return Array.from({ length: count }, () => Array.from({ length: 4 }, () => Array.from({ length: 12 + Math.floor(rand() * 10) }, () => words[Math.floor(rand() * words.length)]).join(" ") + ".").join(" ")).join("\n\n");
});

T("Text Diff & Side-by-Side Comparison Tool", "text", "Line-by-line diff highlighting additions and deletions between two drafts.", [
  FIELD.textarea("a", "Original text", "Hook in first 2 seconds\nAdd Hindi captions\nEnd with CTA", { rows: 6 }), FIELD.textarea("b", "Revised text", "Hook in first 2 seconds\nAdd Hinglish captions\nShow result before process\nEnd with WhatsApp CTA", { rows: 6 })
], (v) => {
  const A = String(v.a || "").split("\n"), B = String(v.b || "").split("\n");
  if (A.length > 600 || B.length > 600) throw new Error("Compare fewer than 600 lines at a time.");
  const dp = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const rows = []; let i = 0, j = 0;
  while (i < A.length || j < B.length) { if (i < A.length && j < B.length && A[i] === B[j]) { rows.push(["same", A[i], B[j]]); i++; j++; } else if (j < B.length && (i >= A.length || dp[i][j + 1] >= dp[i + 1][j])) { rows.push(["add", "", B[j]]); j++; } else { rows.push(["del", A[i], ""]); i++; } }
  const adds = rows.filter((r) => r[0] === "add").length, dels = rows.filter((r) => r[0] === "del").length;
  return { text: `${adds} added · ${dels} removed · ${rows.filter((r) => r[0] === "same").length} unchanged`, html: `<table class="ncw-diff"><thead><tr><th>Original</th><th>Revised</th></tr></thead><tbody>${rows.map((r) => `<tr class="is-${r[0]}"><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</tbody></table>` };
});

T("Fancy Unicode Font & Bio Styler", "text", "Bold, italic, monospace and small-caps Unicode text for Instagram/YouTube bios.", [
  FIELD.textarea("text", "Text to stylize", "Natwar Creative World Hisar", { rows: 2 })
], (v) => {
  const bold = (s) => s.replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1d400 + c.charCodeAt(0) - 65)).replace(/[a-z]/g, (c) => String.fromCodePoint(0x1d41a + c.charCodeAt(0) - 97)).replace(/[0-9]/g, (c) => String.fromCodePoint(0x1d7ce + c.charCodeAt(0) - 48));
  const mono = (s) => s.replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1d670 + c.charCodeAt(0) - 65)).replace(/[a-z]/g, (c) => String.fromCodePoint(0x1d68a + c.charCodeAt(0) - 97)).replace(/[0-9]/g, (c) => String.fromCodePoint(0x1d7f6 + c.charCodeAt(0) - 48));
  const smallCapsMap = { a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ" };
  const small = (s) => s.toLowerCase().split("").map((c) => smallCapsMap[c] || c).join("");
  const t = String(v.text || "Natwar Creative World");
  return `BOLD\n${bold(t)}\n\nMONOSPACE\n${mono(t)}\n\nSMALL CAPS\n${small(t)}\n\nDECORATED\n✦ ${t} ✦\n\nNote: fancy fonts are Unicode styling — keep your legal brand name in plain text for search and invoices.`;
});

T("Cryptographic Password & API Key Generator", "text", "Web-Crypto strong passwords, UUIDs and hex API keys with an entropy estimate.", [
  FIELD.select("kind", "Generate", "password", [["password", "Password"], ["uuid", "UUID v4"], ["apikey", "API key (hex)"]]), FIELD.number("count", "Count", 5, { min: 1, max: 50 }), FIELD.number("length", "Length (chars / bytes for keys)", 20, { min: 8, max: 128 }), FIELD.check("symbols", "Include symbols", true)
], (v) => {
  const count = clamp(Math.round(num(v.count, 5)), 1, 50), len = clamp(Math.round(num(v.length, 20)), 8, 128); const out = [];
  if (v.kind === "uuid") { for (let i = 0; i < count; i++) out.push(crypto.randomUUID()); return out.join("\n"); }
  if (v.kind === "apikey") { const bytes = new Uint8Array(count * 32); crypto.getRandomValues(bytes); for (let i = 0; i < count; i++) out.push([...bytes.slice(i * 32, i * 32 + 32)].map((b) => b.toString(16).padStart(2, "0")).join("")); return out.join("\n") + `\n\nEach key: 256-bit entropy.`; }
  const charset = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789" + (v.symbols ? "!@#$%^&*()-_=+[]{}<>?" : "");
  const arr = new Uint32Array(count * len); crypto.getRandomValues(arr); let k = 0;
  for (let i = 0; i < count; i++) { let s = ""; for (let j = 0; j < len; j++) s += charset[arr[k++] % charset.length]; out.push(s); }
  const bits = Math.round(len * Math.log2(charset.length));
  return out.join("\n") + `\n\nAlphabet ${charset.length} symbols · ≈${bits}-bit entropy per password. Store in a password manager, never in code.`;
});

T("Markdown Live Previewer & HTML Exporter", "text", "Write Markdown on the left, preview clean HTML on the right, copy or download it.", [
  FIELD.textarea("md", "Markdown", "# Reel Hook Formula\n\nWrite a **strong hook**, then show the result.\n\n- Problem in 2 seconds\n- Process in 10 seconds\n- Payoff + CTA\n\n> Captions are not decoration. They are the retention layer.", { rows: 10 })
], (v) => {
  const inline = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const html = String(v.md || "").split("\n").map((line) => { const t = line.trim(); if (t.startsWith("### ")) return `<h3>${inline(t.slice(4))}</h3>`; if (t.startsWith("## ")) return `<h2>${inline(t.slice(3))}</h2>`; if (t.startsWith("# ")) return `<h1>${inline(t.slice(2))}</h1>`; if (t.startsWith("> ")) return `<blockquote>${inline(t.slice(2))}</blockquote>`; if (/^[-*]\s+/.test(t)) return `<li>${inline(t.replace(/^[-*]\s+/, ""))}</li>`; if (!t) return ""; return `<p>${inline(t)}</p>`; }).join("\n").replace(/(<li>[\s\S]*?<\/li>\n?)+/g, (m) => `<ul>\n${m}</ul>\n`);
  return { html: `<div class="ncw-md-preview">${html}</div><pre class="ncw-code">${esc(html)}</pre>`, text: html, actions: [{ label: "Download HTML", run: () => downloadText("markdown-preview.html", `<!doctype html><meta charset="utf-8"><title>Markdown preview</title>${html}`) }] };
});

T("Random Name Picker & Giveaway Winner Selector", "text", "Fair crypto-random shuffle pick from a participant list (duplicates = extra entries).", [
  FIELD.textarea("names", "Entries (one per line, duplicates allowed)", "Asha\nRohit\nPriya\nAsha\nKaran\nMeena", { rows: 7 }), FIELD.number("winners", "Winners to pick", 1, { min: 1, max: 20 })
], (v) => {
  const entries = String(v.names || "").split("\n").map((x) => x.trim()).filter(Boolean); if (!entries.length) throw new Error("Paste at least one entry.");
  const pool = [...entries]; const winners = []; const n = clamp(Math.round(num(v.winners, 1)), 1, Math.min(20, new Set(pool).size || 1));
  const randInt = (max) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % max; };
  const distinct = [...new Set(pool)];
  for (let i = 0; i < n; i++) { const idx = randInt(distinct.length); winners.push(distinct.splice(idx, 1)[0]); }
  return `Entries: ${entries.length} line(s) · ${new Set(entries).size} unique\n\nWINNERS\n${winners.map((w, i) => `${i + 1}. ${w}`).join("\n")}`;
});

T("Pomodoro Focus Timer & Task Sprint Tracker", "text", "Work/break cycles with Web Audio chime and session log to keep focused sprints on track.", [
  FIELD.number("work", "Work minutes", 25, { min: 1, max: 180 }), FIELD.number("breakMins", "Break minutes", 5, { min: 1, max: 60 }), FIELD.number("cycles", "Cycles", 4, { min: 1, max: 12 }), FIELD.text("task", "Focus task", "Edit reel v2")
], (v) => ({ html: `<div class="ncw-timer-box"><div class="ncw-timer-display" data-pomo-display>${pad2(Math.round(num(v.work, 25)))}:00</div><p data-pomo-label>Ready — ${esc(v.task || "Focus session")}</p><div class="ncw-timer-actions"><button type="button" class="btn btn--primary btn--small" data-pomo-start>Start / Pause</button><button type="button" class="btn btn--tonal btn--small" data-pomo-reset>Reset</button></div><div class="ncw-pomo-log" data-pomo-log></div></div>`, text: `Pomodoro plan\nWork: ${v.work} min × ${v.cycles} cycles\nBreak: ${v.breakMins} min\nTask: ${v.task}` }), { mount(root, ctx) {
  let interval = null, remaining = 0, phase = "work", cycle = 1;
  const stop = () => { if (interval) clearInterval(interval); interval = null; };
  ctx.cleanup.push(stop);
  const render = () => { const d = $("[data-pomo-display]", ctx.outputEl); if (d) d.textContent = `${pad2(Math.floor(remaining / 60))}:${pad2(remaining % 60)}`; const l = $("[data-pomo-label]", ctx.outputEl); if (l) l.textContent = `${phase === "work" ? "Working" : "Break"} — cycle ${cycle} — ${ctx.values().task || "Focus"}`; };
  const setPhase = (p) => { phase = p; const vals = ctx.values(); remaining = Math.round((p === "work" ? num(vals.work, 25) : num(vals.breakMins, 5)) * 60); render(); };
  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-pomo-reset]")) { stop(); cycle = 1; setPhase("work"); const log = $("[data-pomo-log]", ctx.outputEl); if (log) log.innerHTML = ""; return; }
    if (!e.target.closest("[data-pomo-start]")) return;
    if (interval) { stop(); return; }
    if (!remaining) setPhase("work");
    interval = setInterval(() => { remaining--; render(); if (remaining <= 0) { beep(phase === "work" ? 880 : 660, 220, .09); const log = $("[data-pomo-log]", ctx.outputEl); if (log) log.innerHTML += `<div>${phase === "work" ? "Work" : "Break"} complete · cycle ${cycle}</div>`; if (phase === "work") setPhase("break"); else { cycle++; if (cycle > Math.max(1, num(ctx.values().cycles, 4))) { stop(); const l = $("[data-pomo-label]", ctx.outputEl); if (l) l.textContent = "Session complete. Great work."; } else setPhase("work"); } } }, 1000);
  });
} });

/* ---------- Category 9: Architect & Construction (Tools 92–101) ---------- */
T("Indian Land Area Unit Converter", "construction", "Bigha, Kanal, Marla, Gaj, Acre, Hectare and Sq Ft with state-wise bigha presets (estimates).", [
  FIELD.number("value", "Value", 1, { min: 0, step: .01 }), FIELD.select("from", "From unit", "bigha", [["bigha", "Bigha"], ["kanal", "Kanal"], ["marla", "Marla"], ["gaj", "Gaj / Sq Yard"], ["acre", "Acre"], ["hectare", "Hectare"], ["sqft", "Sq Ft"]]), FIELD.select("state", "Bigha preset", "UP", [["UP", "Uttar Pradesh Pakka (≈27,225 sq ft)"], ["Haryana", "Haryana (≈43,560 sq ft)"], ["Punjab", "Punjab (≈10,890 sq ft)"], ["Rajasthan", "Rajasthan (≈27,000 sq ft)"]])
], (v) => {
  const bighaSqft = { UP: 27225, Haryana: 43560, Punjab: 10890, Rajasthan: 27000 }[v.state] || 27225;
  const toSqft = { bigha: bighaSqft, kanal: 5445, marla: 272.25, gaj: 9, acre: 43560, hectare: 107639.104, sqft: 1 };
  const sqft = num(v.value) * (toSqft[v.from] || 1);
  const row = (label, val, unit) => `${label}: ${fmt(val, 3)} ${unit}`;
  return `${fmt(num(v.value), 3)} ${v.from} (${v.state} bigha preset) =\n${row("Square feet", sqft, "sq ft")}\n${row("Gaj / Sq Yard", sqft / 9, "gaj")}\n${row("Marla", sqft / 272.25, "marla")}\n${row("Kanal", sqft / 5445, "kanal")}\n${row("Bigha", sqft / bighaSqft, "bigha")}\n${row("Acre", sqft / 43560, "acre")}\n${row("Hectare", sqft / 107639.104, "hectare")}\n\nNote: bigha varies by tehsil/revenue record — verify with local records before a transaction.`;
});

T("Brick & Mortar Wall Calculator", "construction", "Bricks, cement bags and sand for 4.5in and 9in walls with openings and wastage.", [
  FIELD.number("lenFt", "Wall length (ft)", 12, { min: 0, step: .1 }), FIELD.number("hFt", "Wall height (ft)", 10, { min: 0, step: .1 }), FIELD.select("thick", "Wall thickness", "9", [["4.5", "4.5 inch (half brick)"], ["9", "9 inch (full brick)"]]), FIELD.number("openings", "Openings area (sq ft)", 12, { min: 0 }), FIELD.number("wastage", "Wastage %", 5, { min: 0, max: 30 }), FIELD.select("mix", "Mortar mix (cement:sand)", "1:4", [["1:3", "1:3 rich"], ["1:4", "1:4 standard"], ["1:6", "1:6 lean"]])
], (v) => {
  const area = Math.max(0, num(v.lenFt) * num(v.hFt) - num(v.openings, 0)); const areaM2 = area * .092903;
  const isHalf = num(v.thick, 9) === 4.5;
  const thickM = (isHalf ? 4.5 : 9) / 39.3701;
  const wallM3 = areaM2 * thickM;
  // Standard Indian modular brick (190×90×90 mm; solid = 0.001539 m³) with 10mm mortar joint:
  // 500 bricks/m³ for 9in full-brick wall; 50 bricks/m² (~437 bricks/m³) for 4.5in half-brick partition.
  const brickSolidVol = .19 * .09 * .09;
  const netBricks = isHalf ? Math.ceil(areaM2 * 50) : Math.ceil(wallM3 * 500);
  const bricks = Math.ceil(netBricks * (1 + num(v.wastage, 5) / 100));
  const wetMortar = Math.max(0, wallM3 - netBricks * brickSolidVol) * 1.15;
  const [cPart, sPart] = String(v.mix).split(":").map(Number); const dry = wetMortar * 1.33; const cementVol = dry * cPart / (cPart + sPart); const sandVol = dry * sPart / (cPart + sPart);
  const bags = cementVol * 1440 / 50;
  return `Wall area: ${fmt(area, 1)} sq ft · Thickness: ${v.thick} in\nWall volume: ${fmt(wallM3, 3)} m³\nBricks needed (+${v.wastage}% wastage): ${int(bricks)} bricks\nMortar (${v.mix}): wet ${fmt(wetMortar, 3)} m³ · dry ${fmt(dry, 3)} m³\nCement: ${fmt(cementVol, 3)} m³ ≈ ${fmt(bags, 1)} bags (50kg)\nSand: ${fmt(sandVol, 3)} m³ ≈ ${fmt(sandVol * 35.3147, 1)} cft\n\nSite estimate only — confirm brick size, joint and mix with your mason/engineer.`;
});

T("Concrete Volume & Mix Calculator", "construction", "Cement bags, sand and aggregate for M10–M25 grades with ready-mix volume breakdown.", [
  FIELD.number("vol", "Wet concrete volume (m³)", 2, { min: 0, step: .1 }), FIELD.select("grade", "Grade", "M20", [["M10", "M10 (1:3:6)"], ["M15", "M15 (1:2:4)"], ["M20", "M20 (1:1.5:3)"], ["M25", "M25 (1:1:2)"]]), FIELD.number("wastage", "Wastage %", 5, { min: 0, max: 30 })
], (v) => {
  const ratios = { M10: [1, 3, 6], M15: [1, 2, 4], M20: [1, 1.5, 3], M25: [1, 1, 2] }[v.grade]; const [c, s, a] = ratios; const sum = c + s + a;
  const wet = num(v.vol, 2) * (1 + num(v.wastage, 5) / 100); const dry = wet * 1.54;
  const cementVol = dry * c / sum, sandVol = dry * s / sum, aggVol = dry * a / sum;
  return `${v.grade} concrete · Wet volume ${fmt(wet, 3)} m³ (incl. wastage)\nDry volume: ${fmt(dry, 3)} m³\nCement: ${fmt(cementVol, 3)} m³ ≈ ${fmt(cementVol * 1440 / 50, 1)} bags (50kg) ≈ ${fmt(cementVol * 1440, 0)} kg\nSand: ${fmt(sandVol, 3)} m³ ≈ ${fmt(sandVol * 1600, 0)} kg\nAggregate: ${fmt(aggVol, 3)} m³ ≈ ${fmt(aggVol * 1500, 0)} kg`;
});

T("Floor & Wall Tile Calculator", "construction", "Tiles and boxes for any room with common Indian tile sizes, wastage buffer and cost estimate.", [
  FIELD.number("lenFt", "Room length (ft)", 12, { min: 0, step: .1 }), FIELD.number("widFt", "Room width (ft)", 10, { min: 0, step: .1 }), FIELD.select("tile", "Tile size", "60x60", [["30x30", "30×30 cm"], ["60x60", "60×60 cm"], ["60x120", "60×120 cm"], ["60x40", "40×60 cm"]]), FIELD.number("wastage", "Wastage %", 7, { min: 0, max: 30 }), FIELD.number("perBox", "Tiles per box", 4, { min: 1 })
], (v) => {
  const [tw, th] = String(v.tile).split("x").map(Number); const tileAreaSqft = (tw / 100 * 3.28084) * (th / 100 * 3.28084); const roomArea = num(v.lenFt) * num(v.widFt);
  const tiles = Math.ceil(roomArea / tileAreaSqft * (1 + num(v.wastage, 7) / 100)); const boxes = Math.ceil(tiles / Math.max(1, num(v.perBox, 4)));
  return `Room area: ${fmt(roomArea, 1)} sq ft\nTile: ${v.tile} cm (covers ${fmt(tileAreaSqft, 2)} sq ft each)\nTiles needed (+${v.wastage}% wastage): ${int(tiles)}\nBoxes (${v.perBox}/box): ${int(boxes)} boxes`;
});

T("Wall Paint, Primer & Putty Calculator", "construction", "Litres of paint/primer and putty quantity from room dimensions and coats.", [
  FIELD.number("lenFt", "Room length (ft)", 12, { min: 0, step: .1 }), FIELD.number("widFt", "Room width (ft)", 10, { min: 0, step: .1 }), FIELD.number("hFt", "Ceiling height (ft)", 10, { min: 0, step: .1 }), FIELD.number("openings", "Doors/windows area (sq ft)", 21, { min: 0 }), FIELD.number("coats", "Paint coats", 2, { min: 1, max: 4 }), FIELD.check("ceiling", "Include ceiling", true)
], (v) => {
  const wallArea = Math.max(0, 2 * (num(v.lenFt) + num(v.widFt)) * num(v.hFt) - num(v.openings, 0)); const ceilArea = v.ceiling ? num(v.lenFt) * num(v.widFt) : 0; const total = wallArea + ceilArea;
  const paint = total * num(v.coats, 2) / 140; const primer = total / 180; const puttyKg = total * 1.4 / 100;
  return `Paintable area: ${fmt(total, 0)} sq ft (walls ${fmt(wallArea, 0)}${v.ceiling ? " + ceiling " + fmt(ceilArea, 0) : ""})\nPaint (${v.coats} coats @ ~140 sq ft/L/coat): ${fmt(paint, 1)} litres\nPrimer (@ ~180 sq ft/L): ${fmt(primer, 1)} litres\nWall putty (@ ~1.4 kg/100 sq ft): ${fmt(puttyKg, 1)} kg ≈ ${fmt(puttyKg / 20, 1)} × 20kg bags\n\nCoverage varies by paint brand/surface — keep 10% extra.`;
});

T("TMT Steel Bar Weight Calculator", "construction", "Steel weight per metre, per 12m bar, and total tonnes for 8–32mm bars.", [
  FIELD.select("dia", "Bar diameter (mm)", "12", [["8", "8mm"], ["10", "10mm"], ["12", "12mm"], ["16", "16mm"], ["20", "20mm"], ["25", "25mm"], ["32", "32mm"]]), FIELD.number("length", "Length per bar (m)", 12, { min: .1, step: .5 }), FIELD.number("qty", "Number of bars", 100, { min: 0 })
], (v) => {
  const d = num(v.dia, 12); const perM = d * d / 162; const perBar = perM * num(v.length, 12); const totalKg = perBar * num(v.qty, 100);
  return `${d}mm TMT: ${fmt(perM, 3)} kg/m\nPer ${v.length}m bar: ${fmt(perBar, 2)} kg\nTotal for ${int(num(v.qty, 100))} bars: ${fmt(totalKg, 1)} kg (${fmt(totalKg / 1000, 3)} tonnes)`;
});

T("Carpet, Built-Up & Super Built-Up Area Calculator", "construction", "RERA carpet area from rooms, plus loading to built-up and super built-up.", [
  FIELD.textarea("rooms", "Rooms: name length(ft) x width(ft)", "Living 16x11\nBedroom 12x11\nKitchen 10x8\nBath 7x5", { rows: 5 }), FIELD.number("loading", "Loading % (walls/common)", 25, { min: 0, max: 70 }), FIELD.number("common", "Extra common area %", 10, { min: 0, max: 60 })
], (v) => {
  const rooms = String(v.rooms || "").split("\n").map((x) => x.trim()).filter(Boolean).map((line) => { const m = line.match(/^(.*?)\s*([\d.]+)\s*x\s*([\d.]+)/); if (!m) return null; return { name: m[1].trim(), area: num(m[2]) * num(m[3]) }; }).filter(Boolean);
  const carpet = rooms.reduce((a, r) => a + r.area, 0); const built = carpet / (1 - clamp(num(v.loading, 25), 0, 95) / 100); const superBuilt = built * (1 + num(v.common, 10) / 100);
  return `${rooms.map((r) => `${r.name}: ${fmt(r.area, 1)} sq ft`).join("\n")}\n\nCarpet area: ${fmt(carpet, 1)} sq ft (${fmt(carpet / 9, 1)} sq yd)\nBuilt-up (+${v.loading}% loading): ${fmt(built, 1)} sq ft\nSuper built-up (+${v.common}% common): ${fmt(superBuilt, 1)} sq ft`;
});

T("FAR / FSI & Ground Coverage Calculator", "construction", "Maximum floor area, footprint and floors from plot size and FAR under local building rules.", [
  FIELD.number("plot", "Plot area (sq ft)", 2400, { min: 0 }), FIELD.number("far", "FAR / FSI (%)", 150, { min: 0 }), FIELD.number("coverage", "Max ground coverage (%)", 60, { min: 0, max: 100 }), FIELD.number("floors", "Proposed floors", 3, { min: 1, max: 60 })
], (v) => {
  const plot = num(v.plot); const maxBuilt = plot * num(v.far, 150) / 100; const footprint = plot * clamp(num(v.coverage, 60), 0, 100) / 100; const floorsByFar = footprint ? maxBuilt / footprint : 0;
  return `Plot: ${fmt(plot, 0)} sq ft\nMaximum built-up at ${v.far}% FAR: ${fmt(maxBuilt, 0)} sq ft\nMax footprint at ${v.coverage}% coverage: ${fmt(footprint, 0)} sq ft\nFloors supportable by FAR at max footprint: ${fmt(floorsByFar, 1)}\nProposed ${v.floors} floors → avg floor plate needed: ${fmt(maxBuilt / Math.max(1, num(v.floors, 3)), 0)} sq ft\n\nCheck local bye-laws for setbacks, height and parking before designing.`;
});

T("Plastering & Flooring Mortar Calculator", "construction", "Cement and sand for internal/external wall plaster, flooring and mortar with bag estimates.", [
  FIELD.number("area", "Plaster area (sq ft)", 500, { min: 0 }), FIELD.number("thick", "Thickness (mm)", 12, { min: 6, max: 25 }), FIELD.select("mix", "Mix (cement:sand)", "1:4", [["1:3", "1:3 rich"], ["1:4", "1:4 standard"], ["1:6", "1:6 external lean"]]), FIELD.number("wastage", "Wastage %", 10, { min: 0, max: 40 })
], (v) => {
  const wet = num(v.area) * .092903 * (num(v.thick, 12) / 1000) * (1 + num(v.wastage, 10) / 100); const dry = wet * 1.3; const [c, s] = String(v.mix).split(":").map(Number); const sum = c + s;
  const cementVol = dry * c / sum, sandVol = dry * s / sum;
  return `Area: ${fmt(num(v.area), 0)} sq ft · Thickness ${v.thick}mm · Mix ${v.mix}\nWet mortar: ${fmt(wet, 3)} m³\nCement: ${fmt(cementVol * 1440 / 50, 1)} bags (50kg)\nSand: ${fmt(sandVol, 3)} m³ ≈ ${fmt(sandVol * 35.3147, 1)} cft`;
});

T("Water Tank Capacity & Staircase Step Calculator", "construction", "Tank litres for rectangular/cylindrical tanks, or riser/tread steps for stairs.", [
  FIELD.select("mode", "Calculator mode", "tank", [["tank", "Water tank capacity"], ["stairs", "Staircase steps"]]), FIELD.select("shape", "Tank shape", "cylinder", [["cylinder", "Cylinder (overhead)"], ["rect", "Rectangular"]]), FIELD.number("diaFt", "Diameter / Length (ft)", 4, { min: 0, step: .1 }), FIELD.number("widFt", "Width (ft, rectangular)", 3, { min: 0, step: .1 }), FIELD.number("hFt", "Height / depth (ft)", 4, { min: 0, step: .1 }), FIELD.number("riseFt", "Total rise (ft, stairs)", 10, { min: 0, step: .1 }), FIELD.number("riserIn", "Target riser (inches)", 7, { min: 4, max: 10, step: .25 }), FIELD.number("treadIn", "Tread going (inches)", 10, { min: 6, max: 14, step: .5 })
], (v) => {
  if (v.mode === "stairs") { const steps = Math.max(1, Math.ceil(num(v.riseFt, 10) * 12 / num(v.riserIn, 7))); const actualRiser = num(v.riseFt, 10) * 12 / steps; const goingFt = (steps - 1) * num(v.treadIn, 10) / 12; return `Total rise: ${fmt(num(v.riseFt, 10), 1)} ft (${fmt(num(v.riseFt, 10) * 12, 1)} in)\nRisers/steps: ${steps} (actual riser ${fmt(actualRiser, 2)} in)\nTread going per step: ${v.treadIn} in\nTotal horizontal run: ${fmt(goingFt, 1)} ft\n2×riser + going = ${fmt(2 * actualRiser + num(v.treadIn, 10), 1)} in (comfortable ≈ 24–26 in)`; }
  const volFt3 = v.shape === "cylinder" ? Math.PI * Math.pow(num(v.diaFt, 4) / 2, 2) * num(v.hFt, 4) : num(v.diaFt, 4) * num(v.widFt, 3) * num(v.hFt, 4);
  const litres = volFt3 * 28.3168;
  return `${v.shape === "cylinder" ? "Cylindrical" : "Rectangular"} tank volume: ${fmt(volFt3, 1)} cu ft\nCapacity: ${int(litres)} litres (≈ ${fmt(litres / 1000, 2)} kL)\nApprox ${fmt(litres / 135, 1)} person-days at 135 LPCD`;
});

/* ==========================================================================
   Social & research suite (adds 5 tools → 108-tool registry)
   Inspired by the GitHub toolkit audit: trend research (last30days-skill),
   share-link hygiene (cobalt/instaloader workflow), embeds (trypost/publishing),
   caption ops (Instagram content tools) and link-in-bio (profile landing).
   Everything runs client-side: parsing, formatting and two public CORS APIs.
   ========================================================================== */

T("Trend Scout — Last 30 Days", "creator", "Live research brief: what is trending on GitHub and Hacker News now — repos and stories from the last 30 days, ranked by momentum for your next post.", [
  FIELD.select("source", "Source", "both", [["both", "GitHub + Hacker News"], ["github", "GitHub repositories"], ["hn", "Hacker News stories"]]),
  FIELD.text("topic", "Topic filter (optional)", ""),
  FIELD.number("top", "Items per source", 8, { min: 3, max: 20, step: 1 })
], async (v) => {
  const top = clamp(Math.round(num(v.top, 8)), 3, 20);
  const topic = String(v.topic || "").trim();
  const sinceMs = Date.now() - 30 * 864e5;
  const sinceISO = new Date(sinceMs).toISOString().slice(0, 10);
  const sinceUnix = Math.floor(sinceMs / 1000);
  const fetchJson = async (url) => {
    if (typeof fetch !== "function") throw new Error("offline");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { if (timer) clearTimeout(timer); }
  };
  const gh = [], hn = [], notes = [];
  if (v.source === "both" || v.source === "github") {
    try {
      const q = encodeURIComponent(`created:>${sinceISO}${topic ? " " + topic : ""}`);
      const data = await fetchJson(`https://api.github.com/search/repositories?q=${q}&sort=stars&order=desc&per_page=${top}`);
      (Array.isArray(data.items) ? data.items : []).forEach((r) => gh.push({
        title: String(r.full_name || ""),
        meta: `${int(r.stargazers_count)} stars · ${r.language || "—"} · born ${String(r.created_at || "").slice(0, 10)}`,
        blurb: String(r.description || "").slice(0, 150),
        url: String(r.html_url || "https://github.com")
      }));
      if (!gh.length) notes.push("GitHub returned no new repositories for that filter — try a broader topic.");
    } catch (e) {
      notes.push("GitHub live search unavailable (rate limit, CORS or offline) — try again in a minute or open github.com/trending.");
    }
  }
  if (v.source === "both" || v.source === "hn") {
    try {
      const params = new URLSearchParams({ tags: "story", hitsPerPage: "200", numericFilters: `created_at_i>${sinceUnix}` });
      if (topic) params.set("query", topic);
      const data = await fetchJson(`https://hn.algolia.com/api/v1/search?${params.toString()}`);
      (Array.isArray(data.hits) ? data.hits : [])
        .filter((h) => h && h.title)
        .sort((a, b) => (b.points || 0) - (a.points || 0))
        .slice(0, top)
        .forEach((h) => hn.push({
          title: String(h.title),
          meta: `${int(h.points || 0)} points · ${int(h.num_comments || 0)} comments · ${String(h.created_at || "").slice(0, 10)}`,
          blurb: h.url ? String(h.url).replace(/^https?:\/\//, "").slice(0, 120) : "discussion thread",
          url: `https://news.ycombinator.com/item?id=${h.objectID}`
        }));
      if (!hn.length) notes.push("Hacker News returned no stories for that filter — try a broader topic.");
    } catch (e) {
      notes.push("Hacker News live search unavailable (offline or CORS) — try again or open news.ycombinator.com.");
    }
  }
  const section = (label, items) => items.length ? `<div style="margin-top:16px"><div style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:8px">${esc(label)} · last 30 days</div><div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>#</th><th>Item</th><th>Signal</th></tr></thead><tbody>${items.map((it, i) => `<tr><td>${i + 1}</td><td><a href="${esc(it.url)}" target="_blank" rel="noopener"><strong>${esc(it.title)}</strong></a>${it.blurb ? `<div style="font-size:12px;opacity:.75">${esc(it.blurb)}</div>` : ""}</td><td style="font-size:12px;white-space:nowrap">${esc(it.meta)}</td></tr>`).join("")}</tbody></table></div></div>` : "";
  const srcLabel = v.source === "github" ? "GitHub" : v.source === "hn" ? "Hacker News" : "GitHub + Hacker News";
  const html = `
    <p style="margin:0 0 4px"><strong>Trend brief</strong> · sources: ${esc(srcLabel)} · window: last 30 days (since ${esc(sinceISO)})${topic ? ` · topic: <code>${esc(topic)}</code>` : ""}</p>
    ${section("GitHub — new & starred repositories", gh)}
    ${section("Hacker News — top discussions", hn)}
    ${notes.length ? `<p style="margin-top:12px;font-size:13px;opacity:.8">${notes.map((n) => "⚠ " + esc(n)).join("<br />")}</p>` : ""}
    <p style="margin-top:12px;font-size:12px;opacity:.65">Live public APIs (GitHub search + Algolia HN), fetched straight from your browser. Rate limits apply — a research starting point, not a scraper.</p>`;
  const lines = [`TREND BRIEF — LAST 30 DAYS (since ${sinceISO})`, `Sources: ${srcLabel}`, `Topic: ${topic || "(all)"}`, ""];
  if (gh.length) { lines.push("GITHUB — new & starred repositories"); gh.forEach((g, i) => lines.push(`${i + 1}. ${g.title} — ${g.meta}`, g.blurb ? `   ${g.blurb}` : "", g.url)); lines.push(""); }
  if (hn.length) { lines.push("HACKER NEWS — top discussions"); hn.forEach((h, i) => lines.push(`${i + 1}. ${h.title} — ${h.meta}`, `   ${h.url}`)); lines.push(""); }
  notes.forEach((n) => lines.push("NOTE: " + n));
  const report = lines.join("\n");
  return { text: report, html, actions: [
    { label: "Copy brief", run: () => copyText(report, "Trend brief copied") },
    { label: "Download brief .txt", run: () => downloadText(`trend-brief-${sinceISO}.txt`, report) }
  ] };
}, { live: false, keywords: "trend research last 30 days github hacker news viral content ideas newsletter brief what is trending now startup repos" });

T("Social Share Link Cleaner", "seo", "Strip tracking junk from Instagram, YouTube, X, Facebook, TikTok and Amazon share links — igshid, fbclid, gclid, si, utm_* — into clean canonical URLs.", [
  FIELD.textarea("urls", "Share link(s), one per line", "https://www.instagram.com/reel/CxYz123AbC/?igsh=xyz789&utm_source=share&utm_medium=copy_link\nhttps://youtu.be/abcDEF12345?si=tracking456", { rows: 5 }),
  FIELD.check("aggressive", "Aggressive — remove ALL non-essential parameters (test before posting)", false)
], (v) => {
  const TRACKERS = new Set(["igshid", "igsh", "igbl", "ig_rn", "fbclid", "gclid", "dclid", "msclkid", "mc_cid", "mc_eid", "yclid", "twclid", "_hsenc", "_hsmi", "hscatracking", "veroid", "ref_src", "ref_url", "si", "feature", "pp", "mibextid", "fb_action_ids", "fb_action_types", "fb_source", "action_object_map", "action_type_map", "action_ref_map", "share_id", "share_medium", "share_source", "share_tag", "s_kwcid", "cmpid", "ncid", "mbid", "igshid"]);
  const ESSENTIAL = new Set(["v", "list", "t", "id"]);
  const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "rebrand.ly", "buff.ly", "shorturl.at", "lnkd.in", "vt.tiktok.com", "vm.tiktok.com"]);
  const platformOf = (h) => {
    if (/instagram\.com$/.test(h)) return "Instagram";
    if (/(^|\.)youtube\.com$/.test(h) || h === "youtu.be") return "YouTube";
    if (/(^|\.)x\.com$/.test(h) || /twitter\.com$/.test(h)) return "X";
    if (/facebook\.com$/.test(h)) return "Facebook";
    if (/tiktok\.com$/.test(h)) return "TikTok";
    if (/amazon\.[a-z.]+$/.test(h)) return "Amazon";
    if (/linkedin\.com$/.test(h)) return "LinkedIn";
    if (/reddit\.com$/.test(h)) return "Reddit";
    return h.replace(/^www\./, "");
  };
  const cleanOne = (raw) => {
    let input = String(raw || "").trim();
    if (!input) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(input)) input = "https://" + input;
    let u;
    try { u = new URL(input); } catch { return { raw, error: "Not a valid URL" }; }
    const removed = [];
    let host = u.hostname.toLowerCase();
    if (host === "youtu.be") {
      const id = u.pathname.slice(1).split("/")[0];
      u = new URL("https://www.youtube.com/watch");
      u.searchParams.set("v", id);
      removed.push("youtu.be → youtube.com/watch");
      host = "www.youtube.com";
    }
    if (/(^|\.)?twitter\.com$/.test(host)) { u.hostname = "x.com"; removed.push("twitter.com → x.com"); host = "x.com"; }
    if (host === "instagr.am") { u.hostname = "instagram.com"; removed.push("instagr.am → instagram.com"); host = "instagram.com"; }
    if (/^(m|mbasic|web|mobile)\.facebook\.com$/.test(host)) { u.hostname = "facebook.com"; removed.push(host + " → facebook.com"); host = "facebook.com"; }
    if (/^(m|mobile|music)\.tiktok\.com$/.test(host)) { u.hostname = "www.tiktok.com"; removed.push(host + " → www.tiktok.com"); host = "www.tiktok.com"; }
    if (/^(m|mobile)\./.test(host)) { u.hostname = u.hostname.replace(/^(m|mobile)\./, "www."); removed.push(host + " → www."); host = u.hostname; }
    const shortener = SHORTENERS.has(host.replace(/^www\./, ""));
    const keep = new URLSearchParams();
    for (const [k, val] of u.searchParams.entries()) {
      const lk = k.toLowerCase();
      const isTracker = lk.startsWith("utm_") || TRACKERS.has(lk);
      const drop = isTracker || (v.aggressive && !ESSENTIAL.has(lk));
      if (drop) { if (!removed.includes(k)) removed.push(k); } else keep.set(k, val);
    }
    u.search = keep.toString() ? "?" + keep.toString() : "";
    u.hash = "";
    let clean = u.toString().replace(/\?$/, "");
    clean = clean.replace(/\/$/, (m, off, s) => (s.includes("?") ? m : m));
    return { raw: String(raw).trim(), clean, platform: platformOf(host), removed, shortener };
  };
  const rows = String(v.urls || "").split("\n").map(cleanOne).filter(Boolean);
  if (!rows.length) {
    return { text: "Paste at least one share link to clean it.", html: `<p style="margin:0">Paste at least one share link (one per line) — Instagram, YouTube, X, Facebook, TikTok, Amazon…</p>` };
  }
  const cell = (r) => r.error
    ? `<span style="color:#f87171">${esc(r.error)}</span>`
    : `<code style="word-break:break-all">${esc(r.clean)}</code>` + (r.shortener ? `<div style="font-size:12px;opacity:.75">Short link — open it once in your browser, then paste the final URL back here</div>` : "");
  const table = `<div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>#</th><th>Platform</th><th>Clean link</th><th>Removed</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.platform || "—")}</td><td>${cell(r)}</td><td style="font-size:12px">${r.removed.length ? esc(r.removed.join(", ")) : "—"}</td></tr>`).join("")}</tbody></table></div>`;
  const totalRemoved = rows.reduce((n, r) => n + (r.removed ? r.removed.length : 0), 0);
  const html = `<p style="margin:0 0 10px"><strong>${rows.length} link(s)</strong> · <strong>${totalRemoved}</strong> tracking parameter(s) removed${v.aggressive ? " · aggressive mode on" : ""}</p>${table}<p style="margin-top:10px;font-size:12px;opacity:.65">Clean links share the same content without fingerprinting you or the person you send them to. Short links can't be resolved from a browser (CORS) — open them once to reveal the real URL.</p>`;
  const report = ["CLEANED SHARE LINKS", "", ...rows.map((r) => r.error ? `✗ ${r.raw}\n   ${r.error}` : `${r.raw}\n → ${r.clean}${r.removed.length ? `\n   removed: ${r.removed.join(", ")}` : ""}`)].join("\n");
  const cleanOnly = rows.map((r) => r.error ? r.raw : r.clean).join("\n");
  return { text: report, html, actions: [
    { label: "Copy cleaned links", run: () => copyText(cleanOnly, "Clean links copied") },
    { label: "Download report .txt", run: () => downloadText("cleaned-links.txt", report) }
  ] };
}, { keywords: "clean url strip tracking remove utm igshid fbclid gclid parameters share link instagram youtube x facebook tiktok amazon canonical tidy short link" });

T("Embed Code Builder", "seo", "Turn a YouTube, Instagram, TikTok, Vimeo or X post into a paste-ready embed — responsive iframe or official snippet with ratio and autoplay controls.", [
  FIELD.text("url", "Post / video link", "https://www.youtube.com/watch?v=lGnm84B0OEY"),
  FIELD.select("ratio", "Aspect ratio", "16:9", [["16:9", "16:9 — standard video"], ["1:1", "1:1 — square"], ["9:16", "9:16 — vertical / Reels"]]),
  FIELD.number("width", "Width (px, fixed mode)", 560, { min: 240, max: 1280, step: 10 }),
  FIELD.check("responsive", "Responsive (fluid width, ratio locked)", true),
  FIELD.check("muted", "Autoplay muted (YouTube only)", false)
], (v) => {
  const detect = (raw) => {
    let input = String(raw || "").trim();
    if (!input) return null;
    if (!/^https?:\/\//i.test(input)) input = "https://" + input;
    let u;
    try { u = new URL(input); } catch { return { error: "That is not a valid URL." }; }
    const h = u.hostname.replace(/^www\./, "").toLowerCase();
    const path = u.pathname;
    let m;
    if (/(^|\.)youtube\.com$/.test(h) || h === "youtu.be") {
      const id = h === "youtu.be" ? path.slice(1).split("/")[0] : (u.searchParams.get("v") || (path.match(/\/(?:shorts|embed|live)\/([\w-]{6,})/) || [])[1]);
      if (id) return { platform: "YouTube", embed: `https://www.youtube-nocookie.com/embed/${id}`, canonical: `https://www.youtube.com/watch?v=${id}`, yt: true };
      return { error: "YouTube link without a video ID — paste a watch, youtu.be or /shorts/ link." };
    }
    if (/(^|\.)instagram\.com$/.test(h)) {
      m = path.match(/^\/(p|reel|reels|tv)\/([\w-]+)/);
      if (m) {
        const kind = m[1] === "reels" ? "reel" : m[1];
        return { platform: "Instagram", embed: `https://www.instagram.com/${kind}/${m[2]}/embed`, canonical: `https://www.instagram.com/${kind}/${m[2]}/` };
      }
      return { error: "Instagram URL not recognised — expected /p/… , /reel/… or /tv/… (short links need one open in a browser first)." };
    }
    if (/(^|\.)tiktok\.com$/.test(h)) {
      m = path.match(/\/(?:@[^/]+\/)?video\/(\d+)/) || path.match(/\/embed\/v2\/(\d+)/);
      if (m) return { platform: "TikTok", embed: `https://www.tiktok.com/embed/v2/${m[1]}`, canonical: `https://www.tiktok.com/video/${m[1]}` };
      return { error: "TikTok short link (vm.tiktok.com) can't be resolved from a browser — open it once and paste the full /@user/video/ URL." };
    }
    if (/(^|\.)vimeo\.com$/.test(h)) {
      m = path.match(/(?:video\/)?(\d+)/);
      if (m) return { platform: "Vimeo", embed: `https://player.vimeo.com/video/${m[1]}`, canonical: `https://vimeo.com/${m[1]}` };
      return { error: "Vimeo link without a video ID." };
    }
    if (/(^|\.)dailymotion\.com$/.test(h) || h === "dai.ly") {
      m = path.match(/\/video\/(\d+)/) || path.match(/^\/(\w+)/);
      if (m) return { platform: "Dailymotion", embed: `https://www.dailymotion.com/embed/video/${m[1]}`, canonical: `https://www.dailymotion.com/video/${m[1]}` };
      return { error: "Dailymotion link without a video ID." };
    }
    if (/(^|\.)x\.com$/.test(h) || h === "twitter.com") {
      m = path.match(/\/\w+\/status\/(\d+)/);
      if (m) return { platform: "X", snippet: true, canonical: `https://x.com/i/status/${m[1]}` };
      return { error: "X link without a status ID." };
    }
    if (/(^|\.)facebook\.com$/.test(h)) {
      return { error: "Facebook embeds need the Meta SDK — open the post menu → Embed, or use the share link instead." };
    }
    return { error: "Unsupported link. Supported: YouTube, Instagram, TikTok, Vimeo, Dailymotion and X." };
  };
  const d = detect(v.url);
  if (!d) return { text: "Paste a video or post link to build its embed code.", html: `<p style="margin:0">Paste a YouTube, Instagram, TikTok, Vimeo, Dailymotion or X link to generate the embed code.</p>` };
  if (d.error) return { text: d.error, html: `<p style="margin:0"><strong>${esc(d.error)}</strong></p><p style="margin:8px 0 0;font-size:13px;opacity:.75">Supported platforms: YouTube · Instagram · TikTok · Vimeo · Dailymotion · X.</p>` };
  const [rw, rh] = String(v.ratio || "16:9").split(":").map(Number);
  const width = clamp(Math.round(num(v.width, 560)), 240, 1280);
  const height = Math.round(width * (rh / rw));
  const ratioCss = `${rw} / ${rh}`;
  let code = "";
  if (d.snippet) {
    code = `<blockquote class="twitter-tweet"><a href="${d.canonical}">Loading post…</a></blockquote>\n<script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>`;
  } else {
    let src = d.embed;
    if (d.yt) src += `?rel=0&modestbranding=1${v.muted ? "&autoplay=1&mute=1" : ""}`;
    const attrs = `loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Embedded ${d.platform} post"`;
    code = v.responsive
      ? `<div style="position:relative;width:100%;aspect-ratio:${ratioCss};max-width:${width}px">\n  <iframe src="${src}" style="position:absolute;inset:0;width:100%;height:100%;border:0" ${attrs}></iframe>\n</div>`
      : `<iframe src="${src}" width="${width}" height="${height}" style="border:0;aspect-ratio:${ratioCss}" ${attrs}></iframe>`;
  }
  const preview = d.snippet ? "" : `<div style="max-width:${width}px;margin:14px 0">${code}</div>`;
  const html = `
    <p style="margin:0 0 4px">Detected <strong>${esc(d.platform)}</strong> · <code>${esc(d.canonical)}</code></p>
    ${preview}
    <div style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:6px">Embed code</div>
    <pre style="background:rgba(128,128,128,.14);padding:12px;border-radius:10px;overflow:auto;font-size:12px;white-space:pre-wrap;word-break:break-all;margin:0">${esc(code)}</pre>
    <p style="margin-top:10px;font-size:12px;opacity:.65">${d.snippet ? "X uses its official widgets.js snippet — paste it where scripts are allowed (often before &lt;/body&gt;)." : "Paste the code into your page/Post HTML. "}${v.muted && !d.yt ? " Autoplay-muted applies to YouTube only." : ""}</p>`;
  return { text: code, html, actions: [
    { label: "Copy embed code", run: () => copyText(code, "Embed code copied") },
    { label: "Copy link", run: () => copyText(d.canonical, "Link copied") }
  ] };
}, { keywords: "embed iframe code youtube instagram tiktok vimeo dailymotion x twitter post video responsive autoplay website blog paste" });

T("Caption & Hashtag Formatter", "creator", "Clean a caption for posting: platform limits, hashtag extraction, dedupe and a paste-ready first-comment block for Instagram, X, LinkedIn and YouTube.", [
  FIELD.textarea("caption", "Caption / post text", "Shot on a Tuesday. Cut on Thursday. Live by Friday.\n\nThis is how a 10-year studio actually ships: brief → rough → mastered → measured.\n\n#reelsediting #filmmaking #hisar #creativeagency #natwarcreative #videoproduction #colorgrading #reelsediting", { rows: 7 }),
  FIELD.select("platform", "Target platform", "instagram", [["instagram", "Instagram (2,200 chars)"], ["x", "X (280 chars)"], ["linkedin", "LinkedIn (3,000 chars)"], ["youtube", "YouTube description (5,000)"], ["threads", "Threads (500 chars)"], ["facebook", "Facebook (63,206 chars)"]]),
  FIELD.check("dedupe", "Remove duplicate hashtags", true),
  FIELD.check("firstComment", "Split hashtags into a first-comment block", true),
  FIELD.check("tidy", "Tidy blank lines & trailing spaces", true)
], (v) => {
  const LIMITS = { instagram: 2200, x: 280, linkedin: 3000, youtube: 5000, threads: 500, facebook: 63206 };
  const LABELS = { instagram: "Instagram", x: "X", linkedin: "LinkedIn", youtube: "YouTube description", threads: "Threads", facebook: "Facebook" };
  const limit = LIMITS[v.platform] || 2200;
  const raw = String(v.caption || "");
  const tags = [];
  const seen = new Set();
  (raw.match(/#[\p{L}\p{N}_]+/gu) || []).forEach((t) => {
    const key = t.toLowerCase();
    if (v.dedupe && seen.has(key)) return;
    if (!v.dedupe) { tags.push(t); return; }
    seen.add(key);
    tags.push(t);
  });
  let body = raw.replace(/#[\p{L}\p{N}_]+/gu, "").replace(/[ \t]+\n/g, "\n");
  if (v.tidy) body = body.replace(/\n{3,}/g, "\n\n").replace(/[ \t]+$/gm, "").trim();
  else body = body.replace(/\n{5,}/g, "\n\n\n\n").trim();
  const charCount = (s) => Array.from(s).length;
  const bodyChars = charCount(body);
  const fullChars = charCount((body + "\n\n" + tags.join(" ")).trim());
  const used = v.firstComment ? bodyChars : fullChars;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const over = used > limit;
  const barColor = over ? "#f87171" : pct > 85 ? "#fbbf24" : "#4ade80";
  const tagBlock = v.firstComment ? tags.join("\n") : tags.join(" ");
  const html = `
    <div style="margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px"><strong>${esc(LABELS[v.platform] || v.platform)} limit</strong><span style="color:${barColor};font-weight:700">${int(used)} / ${int(limit)} chars (${pct}%)</span></div>
      <div style="height:8px;border-radius:99px;background:rgba(128,128,128,.25);overflow:hidden"><div style="height:100%;width:${pct}%;background:${barColor};border-radius:99px"></div></div>
      ${over ? `<div style="font-size:12px;color:#f87171;margin-top:6px">Over the limit by ${int(used - limit)} characters — trim the body or move hashtags to the first comment.</div>` : ""}
    </div>
    <div style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:6px">Caption body</div>
    <div style="white-space:pre-wrap;background:rgba(128,128,128,.1);padding:12px;border-radius:10px;font-size:14px;line-height:1.55">${esc(body) || "<em style='opacity:.6'>Empty caption</em>"}</div>
    ${tags.length ? `<div style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin:14px 0 6px">${v.firstComment ? "First-comment block" : "Hashtags (kept in caption)"} · ${tags.length} tags</div>
    <div style="white-space:pre-wrap;background:rgba(128,128,128,.1);padding:12px;border-radius:10px;font-size:13px;color:#9E5BFF">${esc(tagBlock)}</div>` : `<p style="margin-top:12px;font-size:13px;opacity:.7">No hashtags found in the caption.</p>`}
    <div style="margin-top:12px;font-size:12px;opacity:.65">Stats: ${int(bodyChars)} chars body · ${int(fullChars)} with tags · ${tags.length} hashtag(s)${v.platform === "instagram" && tags.length > 30 ? " · ⚠ Instagram allows max 30" : ""} · ${v.dedupe ? "duplicates removed" : "duplicates kept"}.</div>`;
  const report = `CAPTION — ${LABELS[v.platform] || v.platform} (${used}/${limit} chars${over ? " — OVER LIMIT" : ""})\n\n${body}${tags.length ? `\n\n${v.firstComment ? "FIRST COMMENT" : "HASHTAGS"}\n${tagBlock}` : ""}`;
  const actions = [
    { label: "Copy caption body", run: () => copyText(body, "Caption copied") },
    { label: "Copy hashtags", run: () => copyText(tagBlock, "Hashtags copied") },
    { label: "Download .txt", run: () => downloadText("caption.txt", report) }
  ];
  return { text: report, html, actions };
}, { keywords: "caption hashtag formatter instagram first comment character limit x linkedin threads youtube description dedupe clean emoji spacing post copy" });

T("Link-in-Bio Page Builder", "brand", "A single-file link-in-bio page from your name and links — live preview, copy HTML or download. Hosts anywhere: Cloudflare Pages, GitHub Pages or Netlify.", [
  FIELD.text("name", "Your name / handle", "Natwar Rathore"),
  FIELD.text("tagline", "Tagline", "Creative studio · Hisar → Worldwide"),
  FIELD.textarea("links", "Links — Label | URL (one per line)", "WhatsApp me | https://wa.me/919241111191\nBook a project brief | https://natwarrathore.in/\nYouTube | https://www.youtube.com/@natwarcreative\nInstagram | https://www.instagram.com/natwarcreative\nCreator Lab — free tools | https://natwarrathore.in/tools/", { rows: 7 }),
  FIELD.select("theme", "Theme", "void", [["void", "Void — dark"], ["bone", "Bone — light"], ["acid", "Acid — dark + acid accents"]]),
  FIELD.text("footer", "Footer line", "© Natwar Rathore Creative World")
], (v) => {
  const THEMES = {
    void: { bg: "#08090C", fg: "#F4F3EE", sub: "#9A9DA8", card: "#12141A", border: "rgba(244,243,238,.14)", accent: "#9E5BFF" },
    bone: { bg: "#F4F3EE", fg: "#0B0C0F", sub: "#5A5E68", card: "#FFFFFF", border: "rgba(11,12,15,.14)", accent: "#0B0C0F" },
    acid: { bg: "#08090C", fg: "#F4F3EE", sub: "#B8C46A", card: "#0F1208", border: "rgba(215,255,62,.3)", accent: "#9E5BFF" }
  };
  const t = THEMES[v.theme] || THEMES.void;
  const links = String(v.links || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf("|");
    const label = (i > -1 ? l.slice(0, i) : l).trim();
    let url = (i > -1 ? l.slice(i + 1) : "").trim();
    if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
    return { label, url };
  }).filter((l) => l.label && /^https?:\/\/[^\s]+$/i.test(l.url));
  const name = String(v.name || "Your name").trim() || "Your name";
  const tagline = String(v.tagline || "").trim();
  const footer = String(v.footer || "").trim();
  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} — links</title>
<meta name="description" content="${esc(tagline)}">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:${t.bg};color:${t.fg};font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;padding:36px 18px;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:440px}
h1{font-size:26px;margin:0 0 6px;letter-spacing:-.01em}
p.tag{margin:0 0 26px;color:${t.sub};font-size:14px}
a.card{display:flex;justify-content:space-between;align-items:center;gap:12px;background:${t.card};border:1px solid ${t.border};color:${t.fg};text-decoration:none;padding:16px 18px;border-radius:14px;margin:0 0 12px;font-weight:600;font-size:15px;transition:transform .15s ease,border-color .15s ease}
a.card:hover,a.card:focus-visible{transform:translateY(-2px);border-color:${t.accent}}
a.card .arrow{color:${t.accent}}
footer{margin-top:26px;color:${t.sub};font-size:12px;text-align:center}
</style>
</head>
<body>
<main>
<h1>${esc(name)}</h1>
${tagline ? `<p class="tag">${esc(tagline)}</p>` : `<p class="tag">&nbsp;</p>`}
${links.map((l) => `<a class="card" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}<span class="arrow" aria-hidden="true">&#8599;</span></a>`).join("\n")}
${footer ? `<footer>${esc(footer)}</footer>` : ""}
</main>
</body>
</html>`;
  const html = `
    <p style="margin:0 0 8px;font-size:13px;opacity:.8">Single-file page · ${links.length} valid link(s) · no build step, no JS — drop the file on any static host.</p>
    <iframe title="Link-in-bio preview" srcdoc="${esc(page)}" style="width:100%;height:420px;border:1px solid rgba(128,128,128,.35);border-radius:12px;background:${t.bg}"></iframe>
    ${links.length ? "" : `<p style="margin-top:10px;font-size:13px;color:#fbbf24">No valid links yet — use <code>Label | https://…</code> per line.</p>`}
    <details style="margin-top:12px"><summary style="cursor:pointer;font-size:12px;opacity:.75">View / copy the HTML source</summary>
    <pre style="background:rgba(128,128,128,.14);padding:12px;border-radius:10px;overflow:auto;font-size:11px;white-space:pre-wrap;word-break:break-all;margin-top:8px">${esc(page)}</pre></details>`;
  return { text: page, html, actions: [
    { label: "Copy page HTML", run: () => copyText(page, "Link-in-bio HTML copied") },
    { label: "Download .html", run: () => downloadText("link-in-bio.html", page, "text/html;charset=utf-8") }
  ] };
}, { keywords: "link in bio landing page personal links instagram bio url list single page html export portfolio links micro site" });


/* ==========================================================================
   Public APIs suite (adds 5 tools → 113-tool registry)
   Parsed from github.com/public-apis/public-apis — only keyless, CORS-enabled
   endpoints that survive a browser origin check were adopted:
   Open-Meteo (weather), Datamuse (words), frankfurter (FX), MyMemory
   (translation) and the public-apis README itself (raw.githubusercontent).
   ========================================================================== */

T("Shoot Day Weather Planner", "creator", "Outdoor shoot forecast in one glance: 7-day outlook with sunrise/sunset, rain, wind and heat verdicts — powered by live Open-Meteo data for any location.", [
  FIELD.text("location", "Location (city, area)", "Hisar, Haryana"),
  FIELD.number("days", "Days ahead", 7, { min: 3, max: 7, step: 1 })
], async (v) => {
  const fetchJson = async (url) => {
    if (typeof fetch !== "function") throw new Error("offline");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { if (timer) clearTimeout(timer); }
  };
  const CODES = { 0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Rain showers", 81: "Rain showers", 82: "Violent showers", 85: "Snow showers", 86: "Snow showers", 95: "Thunderstorm", 96: "Storm + hail", 99: "Storm + hail" };
  const verdict = (d) => {
    const notes = [];
    if ((d.pop ?? 0) >= 60) notes.push({ t: "Rain likely — cover the set", c: "#f87171" });
    else if ((d.pop ?? 0) >= 35) notes.push({ t: "Carry covers", c: "#fbbf24" });
    if ((d.wind ?? 0) >= 30) notes.push({ t: "Windy — lav/deadcat needed", c: "#fbbf24" });
    if ((d.tmax ?? 0) >= 35) notes.push({ t: "Hot — hydrate, gear cooling", c: "#fbbf24" });
    if ((d.tmin ?? 0) <= 8) notes.push({ t: "Cold morning — battery drain", c: "#93c5fd" });
    if (d.code === 45 || d.code === 48) notes.push({ t: "Fog — moody, allow travel time", c: "#93c5fd" });
    if (!notes.length) notes.push({ t: "Good shoot day", c: "#4ade80" });
    return notes;
  };
  try {
    const q = String(v.location || "").trim();
    if (!q) return { text: "Enter a location to plan the shoot day.", html: `<p style="margin:0">Enter a city or area (e.g. <strong>Hisar, Haryana</strong> or <strong>Mumbai</strong>).</p>` };
    const days = clamp(Math.round(num(v.days, 7)), 3, 7);
    const geo = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=en&format=json`);
    const place = geo && Array.isArray(geo.results) && geo.results[0];
    if (!place) return { text: `Location not found: ${q}`, html: `<p style="margin:0">Could not find <strong>${esc(q)}</strong> — try just the city name (e.g. “Hisar” or “Jaipur”).</p>` };
    const f = await fetchJson(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&timezone=auto&forecast_days=${days}`);
    const daily = f && f.daily;
    if (!daily || !Array.isArray(daily.time)) throw new Error("no forecast");
    const rows = daily.time.map((date, i) => {
      const d = {
        code: daily.weather_code[i], tmax: daily.temperature_2m_max[i], tmin: daily.temperature_2m_min[i],
        pop: daily.precipitation_probability_max[i], wind: daily.wind_speed_10m_max[i],
        sunrise: String(daily.sunrise[i] || "").slice(11, 16), sunset: String(daily.sunset[i] || "").slice(11, 16)
      };
      const when = new Date(date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" });
      return { when, d };
    });
    const table = `<div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>Day</th><th>Sky</th><th>°C</th><th>Rain</th><th>Wind</th><th>Sun</th><th>Verdict</th></tr></thead><tbody>${rows.map(({ when, d }) => `<tr><td><strong>${esc(when)}</strong></td><td>${esc(CODES[d.code] || "—")}</td><td>${Math.round(d.tmax)}° / ${Math.round(d.tmin)}°</td><td>${d.pop == null ? "—" : d.pop + "%"}</td><td>${d.wind == null ? "—" : Math.round(d.wind) + " km/h"}</td><td style="white-space:nowrap;font-size:12px">${esc(d.sunrise)}–${esc(d.sunset)}</td><td>${verdict(d).map((n) => `<div style="font-size:12px;color:${n.c};font-weight:700">${esc(n.t)}</div>`).join("")}</td></tr>`).join("")}</tbody></table></div>`;
    const html = `<p style="margin:0 0 10px"><strong>${esc(place.name)}${place.admin1 ? ", " + esc(place.admin1) : ""}${place.country ? " · " + esc(place.country) : ""}</strong> · ${days}-day outlook · local time ${esc(f.timezone_abbreviation || "")}</p>${table}<p style="margin-top:10px;font-size:12px;opacity:.65">Live data by Open-Meteo.com (free, non-commercial). Verdicts are heuristics — always take a call sheet decision yourself.</p>`;
    const report = [`SHOOT DAY WEATHER — ${place.name}${place.admin1 ? ", " + place.admin1 : ""} (${days} days)`, "", ...rows.map(({ when, d }) => `${when} | ${CODES[d.code] || "—"} | ${Math.round(d.tmax)}°/${Math.round(d.tmin)}° | rain ${d.pop ?? "—"}% | wind ${Math.round(d.wind ?? 0)} km/h | sun ${d.sunrise}-${d.sunset} | ${verdict(d).map((n) => n.t).join("; ")}`)].join("\n");
    return { text: report, html, actions: [
      { label: "Copy forecast", run: () => copyText(report, "Forecast copied") },
      { label: "Download .txt", run: () => downloadText(`shoot-weather-${slugify(place.name)}.txt`, report) }
    ] };
  } catch (e) {
    const msg = "Live weather unavailable right now (offline or API blocked). Check your connection and press Run again.";
    return { text: msg, html: `<p style="margin:0">${msg}</p>` };
  }
}, { live: false, keywords: "weather forecast shoot day outdoor rain wind sunrise sunset location open-meteo plan shoot schedule golden hour" });

T("Hook & Jingle Word Finder", "text", "Find the word your line needs: perfect rhymes, near rhymes, synonyms and context associations for hooks, jingles and VO scripts — live from Datamuse.", [
  FIELD.text("word", "Your word", "light"),
  FIELD.select("mode", "Find", "rhyme", [["rhyme", "Perfect rhymes (end)"], ["near", "Near rhymes"], ["syn", "Synonyms"], ["adj", "Adjectives that describe it"], ["trg", "Associated with it (context)"]]),
  FIELD.number("count", "Results", 24, { min: 8, max: 50, step: 1 })
], async (v) => {
  const fetchJson = async (url) => {
    if (typeof fetch !== "function") throw new Error("offline");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { if (timer) clearTimeout(timer); }
  };
  const PARAMS = { rhyme: "rel_rhy", near: "rel_nry", syn: "rel_syn", adj: "rel_jjb", trg: "trg" };
  const LABELS = { rhyme: "perfect rhymes for", near: "near rhymes for", syn: "synonyms for", adj: "adjectives that describe", trg: "words associated with" };
  try {
    const word = String(v.word || "").trim().split(/\s+/)[0] || "";
    if (!word) return { text: "Enter a word to find matches.", html: `<p style="margin:0">Enter a word — e.g. <strong>light</strong>, <strong>brand</strong> or <strong>Hisar</strong>.</p>` };
    const count = clamp(Math.round(num(v.count, 24)), 8, 50);
    const data = await fetchJson(`https://api.datamuse.com/words?${PARAMS[v.mode] || "rel_rhy"}=${encodeURIComponent(word)}&max=${count}`);
    const items = Array.isArray(data) ? data : [];
    if (!items.length) {
      return { text: `No matches for “${word}”.`, html: `<p style="margin:0">No ${esc(LABELS[v.mode] || "matches")} <strong>${esc(word)}</strong> — try another mode or a simpler word.</p>` };
    }
    const chips = items.map((it) => `<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 11px;border:1px solid rgba(128,128,128,.35);border-radius:99px;font-size:13px">${esc(it.word)}${it.score && it.score < 100 ? ` <span style="opacity:.55;font-size:11px">${it.score}</span>` : ""}</span>`).join("");
    const html = `<p style="margin:0 0 10px"><strong>${items.length}</strong> ${esc(LABELS[v.mode] || "matches")} <strong>${esc(word)}</strong> · say it out loud before you commit it to the cut.</p><div>${chips}</div><p style="margin-top:10px;font-size:12px;opacity:.65">Live from Datamuse (free, no key). Scores are relative strength — higher is a tighter match.</p>`;
    const list = items.map((it) => it.word).join("\n");
    return { text: `${LABELS[v.mode] || "Matches"} ${word}:\n${items.map((it) => it.word + (it.score != null ? `  (${it.score})` : "")).join("\n")}`, html, actions: [
      { label: "Copy word list", run: () => copyText(list, "Word list copied") },
      { label: "Open in Datamuse", run: () => window.open(`https://www.datamuse.com/words?${PARAMS[v.mode] || "rel_rhy"}=${encodeURIComponent(word)}`, "_blank", "noopener") }
    ] };
  } catch (e) {
    const msg = "Word service unavailable right now (offline or blocked). Press Run again in a moment.";
    return { text: msg, html: `<p style="margin:0">${msg}</p>` };
  }
}, { live: false, keywords: "rhyme near rhyme synonym word finder hook jingle script vo caption writing lyric rap hindi punjabi associated words datamuse" });

T("Live FX & Freelance Quote Converter", "business", "Convert client quotes with live ECB exchange rates — plus your studio margin — so international invoices and WhatsApp quotes land right the first time.", [
  FIELD.number("amount", "Amount", 1500, { min: 0, step: 1 }),
  FIELD.select("from", "From currency", "USD", [["USD", "USD — US Dollar"], ["EUR", "EUR — Euro"], ["GBP", "GBP — Pound"], ["INR", "INR — Indian Rupee"], ["AED", "AED — UAE Dirham"], ["AUD", "AUD — Australian Dollar"], ["CAD", "CAD — Canadian Dollar"], ["SGD", "SGD — Singapore Dollar"], ["JPY", "JPY — Japanese Yen"], ["CHF", "CHF — Swiss Franc"]]),
  FIELD.select("to", "To currency", "INR", [["INR", "INR — Indian Rupee"], ["USD", "USD — US Dollar"], ["EUR", "EUR — Euro"], ["GBP", "GBP — Pound"], ["AED", "AED — UAE Dirham"]]),
  FIELD.number("margin", "Studio margin / tax buffer (%)", 18, { min: 0, max: 100, step: 1 })
], async (v) => {
  const FALLBACK_PER_USD = { USD: 1, INR: 92.5, EUR: 0.919, GBP: 0.766, JPY: 161.2, AUD: 1.517, CAD: 1.424, SGD: 1.293, CHF: 0.855, AED: 3.673 };
  const SYMS = ["INR", "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "SGD", "CHF"];
  const fetchJson = async (url) => {
    if (typeof fetch !== "function") throw new Error("offline");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { if (timer) clearTimeout(timer); }
  };
  const from = String(v.from || "USD").toUpperCase();
  const to = String(v.to || "INR").toUpperCase();
  const amount = Math.max(0, num(v.amount, 0));
  const margin = clamp(num(v.margin, 0), 0, 100);
  let rates = null, live = false, rateDate = "";
  try {
    const data = await fetchJson(`https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${SYMS.filter((s) => s !== from).join(",")}`);
    if (data && data.rates) { rates = { ...data.rates, [from]: 1 }; live = true; rateDate = String(data.date || ""); }
  } catch (e) { /* fall back to approximations */ }
  const rateOf = (cur) => {
    if (cur === from) return 1;
    if (rates && rates[cur] != null) return rates[cur];
    return (FALLBACK_PER_USD[cur] || 1) / (FALLBACK_PER_USD[from] || 1);
  };
  const rate = to === from ? 1 : rateOf(to);
  const converted = amount * rate;
  const quoted = converted * (1 + margin / 100);
  const curSym = { INR: "₹", USD: "$", EUR: "€", GBP: "£", AED: "د.إ", AUD: "A$", CAD: "C$", SGD: "S$", JPY: "¥", CHF: "CHF " };
  const money2 = (n, c) => `${curSym[c] || c + " "}${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`;
  const approxNote = live && (to === "AED" || from === "AED") ? " · AED is outside the ECB set — that leg is approximated" : "";
  const rows = ["INR", "USD", "EUR", "GBP", "AED"].filter((c) => c !== from).map((c) => `<tr><td><strong>${esc(c)}</strong></td><td>${rateOf(c).toLocaleString("en-IN", { maximumFractionDigits: 4 })}</td><td>${esc(money2(amount * rateOf(c), c))}</td></tr>`).join("");
  const badge = live
    ? `<span style="color:#4ade80;font-weight:700">Live rates</span> · ECB via frankfurter${rateDate ? " · " + esc(rateDate) : ""}${esc(approxNote)}`
    : `<span style="color:#fbbf24;font-weight:700">Offline approximations</span> — verify before quoting a client`;
  const html = `
    <div style="margin-bottom:12px">
      <div style="font-size:12px;opacity:.75;margin-bottom:4px">${badge}</div>
      <div style="font-size:26px;font-weight:800">${esc(money2(converted, to))}</div>
      <div style="font-size:13px;opacity:.85">1 ${esc(from)} = ${rate.toLocaleString("en-IN", { maximumFractionDigits: 4 })} ${esc(to)} · ${esc(money2(amount, from))} converted</div>
      <div style="font-size:13px;color:#9E5BFF;font-weight:700;margin-top:6px">Quote with ${margin}% margin → ${esc(money2(quoted, to))}</div>
    </div>
    <div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>Currency</th><th>Rate from ${esc(from)}</th><th>${esc(money2(amount, from))} equals</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p style="margin-top:10px;font-size:12px;opacity:.65">ECB reference rates (business days). Margin covers fees, tax and revision rounds — adjust to your studio.</p>`;
  const report = `FX QUOTE — ${rateDate || "offline"}${live ? " (live ECB)" : " (approx offline)"}
1 ${from} = ${rate} ${to}
${money2(amount, from)} → ${money2(converted, to)}
With ${margin}% margin → ${money2(quoted, to)}

RATE TABLE (per 1 ${from})
${["INR", "USD", "EUR", "GBP", "AED"].filter((c) => c !== from).map((c) => `1 ${from} = ${rateOf(c)} ${c}`).join("\n")}`;
  return { text: report, html, actions: [
    { label: "Copy quote", run: () => copyText(report, "FX quote copied") },
    { label: "Download .txt", run: () => downloadText("fx-quote.txt", report) }
  ] };
}, { live: false, keywords: "currency exchange rate converter freelance quote invoice international client usd eur gbp aed to inr margin frankfurter ecb live rates" });

T("Bilingual Caption Translator", "creator", "Translate captions and hooks between English, Hindi, Punjabi, Urdu, Bengali, Tamil, Marathi and more — machine draft first, your voice second.", [
  FIELD.textarea("text", "Text to translate", "Your brand does not need more content. It needs one frame people remember. Book the shoot this week.", { rows: 5 }),
  FIELD.select("pair", "Language pair", "en|hi", [["en|hi", "English → हिन्दी"], ["hi|en", "हिन्दी → English"], ["en|pa", "English → ਪੰਜਾਬੀ"], ["en|ur", "English → اردو"], ["en|bn", "English → বাংলা"], ["en|ta", "English → தமிழ்"], ["en|mr", "English → मराठी"], ["en|gu", "English → ગુજરાતી"]])
], async (v) => {
  const fetchJson = async (url) => {
    if (typeof fetch !== "function") throw new Error("offline");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : 0;
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } finally { if (timer) clearTimeout(timer); }
  };
  try {
    const original = String(v.text || "").trim();
    if (!original) return { text: "Paste the caption to translate.", html: `<p style="margin:0">Paste a caption or hook line to translate.</p>` };
    const pair = String(v.pair || "en|hi");
    const truncated = Array.from(original).length > 480;
    const q = truncated ? Array.from(original).slice(0, 480).join("") : original;
    const data = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${encodeURIComponent(pair)}`);
    const out = data && data.responseData && data.responseData.translatedText;
    if (!out) throw new Error("no translation");
    const [sl, tl] = pair.split("|");
    const html = `
      <div style="margin-bottom:12px">
        <div style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:6px">Original · ${esc(sl.toUpperCase())}</div>
        <div style="white-space:pre-wrap;background:rgba(128,128,128,.1);padding:12px;border-radius:10px;font-size:14px;line-height:1.6">${esc(original)}</div>
      </div>
      <div>
        <div style="font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;opacity:.7;margin-bottom:6px">Translation · ${esc(tl.toUpperCase())}</div>
        <div style="white-space:pre-wrap;background:rgba(215,255,62,.08);border:1px solid rgba(215,255,62,.3);padding:12px;border-radius:10px;font-size:15px;line-height:1.7">${esc(out)}</div>
      </div>
      ${truncated ? `<p style="margin-top:8px;font-size:12px;color:#fbbf24">Text trimmed to 480 characters for one request — translate long scripts in parts.</p>` : ""}
      <p style="margin-top:10px;font-size:12px;opacity:.65">Machine translation via MyMemory (free tier). Read it aloud once — Hindi/Punjabi copy lands better with your own phrasing.</p>`;
    return { text: `TRANSLATION ${sl} → ${tl}\n\n${out}`, html, actions: [
      { label: "Copy translation", run: () => copyText(out, "Translation copied") },
      { label: "Download .txt", run: () => downloadText("translation.txt", `ORIGINAL\n${original}\n\nTRANSLATION (${sl}→${tl})\n${out}`) }
    ] };
  } catch (e) {
    const msg = "Translation service unavailable right now (offline, quota or blocked). Press Run again in a moment.";
    return { text: msg, html: `<p style="margin:0">${msg}</p>` };
  }
}, { live: false, keywords: "translate hindi punjabi urdu bengali tamil marathi gujarati caption bilingual english caption translation hinglish" });

T("Public API Finder", "seo", "Search the famous public-apis directory live — 1400+ free APIs for your next feature, filtered to no-auth + CORS-friendly so they work from a browser.", [
  FIELD.text("keyword", "What do you need? (name, description or category)", "weather"),
  FIELD.text("category", "Category filter (optional, e.g. Music, News, Sports)", ""),
  FIELD.check("easy", "Only no-auth + CORS = yes (browser-ready)", true)
], async (v) => {
  const fetchText = async (url) => {
    if (typeof fetch !== "function") throw new Error("offline");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 12000) : 0;
    try {
      const r = await fetch(url, ctl ? { signal: ctl.signal } : {});
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } finally { if (timer) clearTimeout(timer); }
  };
  try {
    const md = await fetchText("https://raw.githubusercontent.com/public-apis/public-apis/master/README.md");
    const SKIP = new Set(["index", "contributing", "license", "readme", "about", "apilayer apis", "mcp servers", "learn more about public apis"]);
    let cat = "";
    const entries = [];
    for (const line of md.split("\n")) {
      // real categories are ### headings; ## headings are section breaks (Index, MCP, License…)
      const h3 = line.match(/^###\s+(.+)$/);
      if (h3) { const name = h3[1].trim(); cat = SKIP.has(name.toLowerCase()) ? "" : name; continue; }
      const h2 = line.match(/^##\s+(.+)$/);
      if (h2) { cat = ""; continue; }
      if (!cat || !line.startsWith("|")) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      if (cells.length < 5) continue;
      const nameCell = cells[0];
      if (!nameCell || /^[-:\s]+$/.test(nameCell)) continue;
      const m = nameCell.match(/^\[([^\]]+)\]\(([^)]+)\)/);
      if (!m) continue;
      entries.push({ name: m[1], url: m[2], desc: cells[1] || "", auth: cells[2] || "", cors: cells[4] || "", cat });
    }
    if (!entries.length) throw new Error("parse failed");
    const kw = String(v.keyword || "").trim().toLowerCase();
    const catF = String(v.category || "").trim().toLowerCase();
    let hits = entries.filter((e) => {
      if (catF && !e.cat.toLowerCase().includes(catF)) return false;
      if (v.easy && !(e.auth.toLowerCase() === "no" && e.cors.toLowerCase() === "yes")) return false;
      if (!kw) return true;
      return (e.name + " " + e.desc + " " + e.cat).toLowerCase().includes(kw);
    });
    const totalAll = entries.length;
    hits = hits.slice(0, 40);
    const table = hits.length ? `<div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>API</th><th>Auth</th><th>CORS</th><th>Category</th></tr></thead><tbody>${hits.map((e) => `<tr><td><a href="${esc(e.url)}" target="_blank" rel="noopener"><strong>${esc(e.name)}</strong></a><div style="font-size:12px;opacity:.75">${esc(e.desc.slice(0, 150))}</div></td><td style="font-size:12px">${esc(e.auth)}</td><td style="font-size:12px">${esc(e.cors)}</td><td style="font-size:12px">${esc(e.cat)}</td></tr>`).join("")}</tbody></table></div>` : `<p style="margin:0">No APIs matched — try a broader keyword (e.g. “weather”, “music”, “news”) or turn off the browser-ready filter.</p>`;
    const html = `
      <p style="margin:0 0 10px"><strong>${hits.length}</strong> match(es) · ${v.easy ? "browser-ready only (no auth + CORS yes)" : "all auth types"} · parsed live from the public-apis repo (${int(totalAll)} APIs indexed)</p>
      ${table}
      <p style="margin-top:10px;font-size:12px;opacity:.65">Source: github.com/public-apis/public-apis — updates as the repo updates. “CORS yes” means the API sends permissive headers; always test a call before shipping.</p>`;
    const report = `PUBLIC API FINDER — ${hits.length} match(es)${v.easy ? " (no-auth + CORS yes)" : ""}
Keyword: ${kw || "(any)"}${catF ? ` | Category: ${catF}` : ""}

${hits.map((e, i) => `${i + 1}. ${e.name} — ${e.desc.slice(0, 120)}\n   Auth: ${e.auth} · CORS: ${e.cors} · ${e.cat}\n   ${e.url}`).join("\n") || "No matches."}`;
    return { text: report, html, actions: [
      { label: "Copy list", run: () => copyText(report, "API list copied") },
      { label: "Download .txt", run: () => downloadText("api-finder.txt", report) },
      { label: "Open the repo", run: () => window.open("https://github.com/public-apis/public-apis", "_blank", "noopener") }
    ] };
  } catch (e) {
    const msg = "Could not load the public-apis directory right now (offline or GitHub unreachable). Press Run again in a moment.";
    return { text: msg, html: `<p style="margin:0">${msg}</p>` };
  }
}, { live: false, keywords: "public api finder free no auth cors developer build mvp weather news music search directory github list backend alternative" });


/* ==========================================================================
   AI Video Studio suite (adds 5 tools -> 119-tool registry)
   Free, no-login, browser-only equivalents of the workflows in Zebracat,
   ChatCut, BudgetPixel, WayinVideo, Videoleap, MagicShot, FluxNote,
   Instories and Vivideo: canvas video editing + MediaRecorder export,
   script-to-scenes faceless maker with TTS preview + SRT, long-to-shorts
   clip maker, 9:16 story templates, headshot framing/backgrounds.
   Server-side AI generation (Veo/Kling/etc.) is not claimed - everything
   here runs locally on the visitor's own files.
   ========================================================================== */
function ncwWrapText(ctx, text, maxW) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
function ncwDrawCover(ctx, src, cw, ch, zoom = 1, focusX = 0.5, focusY = 0.5) {
  const sw = src.videoWidth || src.naturalWidth || src.width;
  const sh = src.videoHeight || src.naturalHeight || src.height;
  if (!sw || !sh) return;
  const scale = Math.max(cw / sw, ch / sh) * zoom;
  const dw = sw * scale, dh = sh * scale;
  const dx = (cw - dw) * focusX;
  const dy = (ch - dh) * focusY;
  ctx.drawImage(src, dx, dy, dw, dh);
}
function ncwPickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  const opts = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  for (const m of opts) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { /* next */ } }
  return "";
}
const NCW_FILTERS = {
  none: "", vivid: "saturate(1.45) contrast(1.12)", mono: "grayscale(1) contrast(1.12)",
  warm: "sepia(.35) saturate(1.2) hue-rotate(-8deg)", cool: "saturate(1.08) hue-rotate(12deg) brightness(1.05)",
  vintage: "sepia(.55) contrast(.92) brightness(1.05)"
};

T("Browser Video Studio — Edit & Export Free", "creator", "Browser video editor: trim, speed, filters, 9:16/1:1/16:9 reframe, captions, mute and Ken Burns — export WebM free, no login, nothing uploads.", [
  FIELD.file("media", "Video or image file", "video/*,image/*"),
  FIELD.select("ratio", "Output frame", "source", [["source", "Keep source ratio"], ["9:16", "9:16 — Reels / Shorts / TikTok"], ["16:9", "16:9 — YouTube"], ["1:1", "1:1 — Square post"], ["4:5", "4:5 — Portrait post"]]),
  FIELD.select("filter", "Filter", "none", [["none", "None"], ["vivid", "Vivid"], ["mono", "Mono"], ["warm", "Warm"], ["cool", "Cool"], ["vintage", "Vintage"]]),
  FIELD.select("speed", "Speed", "1", [["0.5", "0.5× slow motion"], ["1", "1× normal"], ["1.5", "1.5× fast"], ["2", "2× double"]]),
  FIELD.number("start", "Trim start (seconds)", 0, { min: 0, step: 0.5 }),
  FIELD.number("end", "Trim end (seconds, 0 = to end)", 0, { min: 0, step: 0.5 }),
  FIELD.text("overlay", "On-screen text (optional)", ""),
  FIELD.select("overlayPos", "Text position", "bottom", [["bottom", "Bottom"], ["center", "Center"], ["top", "Top"]]),
  FIELD.text("caption", "Caption line to burn in (optional)", ""),
  FIELD.check("mute", "Mute source audio in export", true)
], (v) => ({
  text: "Load a video or image, set trim/filter/ratio/text, then press Export — recording runs in real time and downloads a WebM. Photos get a slow Ken Burns zoom. Everything stays on your device.",
  html: `<div data-ncw-studio><p style="margin:0;font-size:13px;opacity:.8">Select a video or image above, press Run, then use the studio controls below. No uploads — your file never leaves this browser.</p></div>`
}), { live: false, keywords: "video editor online free trim crop resize speed filter text overlay captions burn export webm no login chatcut videoleap vivideo shorts reels 9:16 ken burns slideshow maker", mount(root, ctx) {
  const initStudio = (host) => {
  try {
    const vals = ctx.values();
    const file = vals.media?.[0] || vals.media;
    if (!(file instanceof File)) { host.innerHTML = `<p style="margin:0">Select a <strong>video or image</strong> above and press Run to open the studio. Nothing is uploaded.</p>`; return; }
    const isVideo = file.type.startsWith("video/");
    const url = URL.createObjectURL(file);
    ctx.cleanup.push(() => URL.revokeObjectURL(url));
    host.innerHTML = `
      <div style="position:relative;max-width:720px;margin:0 auto">
        <div data-studio-stage style="position:relative;background:#000;border-radius:12px;overflow:hidden"></div>
        <div data-studio-result style="margin-top:12px"></div>
        <div class="ncw-timer-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <button type="button" class="btn btn--primary btn--small" data-studio-export>Export WebM</button>
          <button type="button" class="btn btn--tonal btn--small" data-studio-stop disabled>Stop &amp; finish</button>
          <span data-studio-status style="align-self:center;font-size:12px;opacity:.75"></span>
        </div>
        <p style="font-size:12px;opacity:.65;margin:8px 0 0">${isVideo ? "Trim/speed/filter/ratio apply to the export recording (it plays in real time). Audio is included when not muted and the browser allows it; otherwise the export is silent — add music in any editor." : "Photo mode: slow Ken Burns zoom over the trim length (end seconds, default 6s). Use trim end = duration for photos."}</p>
      </div>`;
    const stage = $("[data-studio-stage]", host);
    const result = $("[data-studio-result]", host);
    const status = $("[data-studio-status]", host);
    const exportBtn = $("[data-studio-export]", host);
    const stopBtn = $("[data-studio-stop]", host);
    const canvas = document.createElement("canvas");
    canvas.className = "ncw-canvas";
    canvas.style.display = "block"; canvas.style.width = "100%"; canvas.style.height = "auto";
    stage.appendChild(canvas);
    const cctx = canvas.getContext("2d");
    let mediaEl = null, mediaReady = false, audioCtxRef = null, audioSourceDone = false;
    const drawFrame = (zoomNow) => {
      const cur = ctx.values();
      const cw = canvas.width, ch = canvas.height;
      if (!cw || !ch || !mediaReady) return;
      cctx.save();
      cctx.filter = NCW_FILTERS[cur.filter] || "";
      const ratio = String(cur.ratio || "source");
      const srcRatio = (mediaEl.videoWidth || mediaEl.naturalWidth || 16) / (mediaEl.videoHeight || mediaEl.naturalHeight || 9);
      const outRatio = ratio === "source" ? srcRatio : ratio.split(":").map(Number).reduce((a, b) => a / b);
      if (Math.abs(outRatio - srcRatio) > 0.02) {
        cctx.filter = "blur(26px) brightness(.72)";
        ncwDrawCover(cctx, mediaEl, cw, ch, 1.12);
        cctx.filter = NCW_FILTERS[cur.filter] || "";
        const s = Math.min(cw / (mediaEl.videoWidth || mediaEl.naturalWidth), ch / (mediaEl.videoHeight || mediaEl.naturalHeight));
        const dw = (mediaEl.videoWidth || mediaEl.naturalWidth) * s, dh = (mediaEl.videoHeight || mediaEl.naturalHeight) * s;
        cctx.drawImage(mediaEl, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      } else {
        ncwDrawCover(cctx, mediaEl, cw, ch, zoomNow || 1);
      }
      cctx.restore();
      const drawTexts = (txt, pos, size, base) => {
        if (!txt) return;
        cctx.font = `800 ${size}px Sora, sans-serif`;
        cctx.textAlign = "center";
        const lines = ncwWrapText(cctx, txt, cw * 0.86).slice(0, 3);
        const lh = size * 1.18;
        let y = pos === "top" ? ch * 0.1 + size : pos === "center" ? ch / 2 - (lines.length - 1) * lh / 2 : ch * 0.82 - (lines.length - 1) * lh;
        cctx.shadowColor = "rgba(0,0,0,.65)"; cctx.shadowBlur = 10;
        cctx.fillStyle = "#FFFFFF";
        lines.forEach((ln) => { cctx.fillText(ln, cw / 2, y); y += lh; });
        cctx.shadowBlur = 0;
      };
      drawTexts(String(cur.overlay || ""), String(cur.overlayPos || "bottom"), Math.round(cw * 0.052), 0);
      const cap = String(cur.caption || "").trim();
      if (cap) {
        cctx.font = `700 ${Math.round(cw * 0.036)}px Sora, sans-serif`;
        const capLines = ncwWrapText(cctx, cap, cw * 0.8).slice(0, 2);
        const lh = Math.round(cw * 0.036) * 1.3;
        const bw = Math.min(cw * 0.9, Math.max(...capLines.map((l) => cctx.measureText(l).width)) + 36);
        const bh = capLines.length * lh + 20;
        cctx.fillStyle = "rgba(0,0,0,.58)";
        const bx = (cw - bw) / 2, by = ch - bh - ch * 0.045;
        cctx.beginPath();
        if (cctx.roundRect) cctx.roundRect(bx, by, bw, bh, 14); else cctx.rect(bx, by, bw, bh);
        cctx.fill();
        cctx.fillStyle = "#FFFFFF"; cctx.textAlign = "center";
        capLines.forEach((ln, i) => cctx.fillText(ln, cw / 2, by + 24 + i * lh));
      }
    };
    let raf = 0, recording = null, recStart = 0, chunks = [];
    const stopExport = () => {
      if (recording && recording.state !== "inactive") { try { recording.stop(); } catch (e) { /* noop */ } }
    };
    const finish = () => {
      cancelAnimationFrame(raf); raf = 0;
      const mime = recording ? recording.mimeType : "video/webm";
      const blob = new Blob(chunks, { type: mime || "video/webm" });
      chunks = [];
      recording = null;
      exportBtn.disabled = false; exportBtn.textContent = "Export WebM";
      stopBtn.disabled = true;
      if (mediaEl && mediaEl.tagName === "VIDEO") { try { mediaEl.pause(); } catch (e) { /* noop */ } }
      if (!blob.size) { status.textContent = "Export produced no data — try again."; return; }
      const outUrl = URL.createObjectURL(blob);
      ctx.cleanup.push(() => URL.revokeObjectURL(outUrl));
      const ext = mime.includes("mp4") ? "mp4" : "webm";
      result.innerHTML = `<video controls playsinline src="${outUrl}" style="max-width:100%;border-radius:12px"></video><p style="margin:8px 0 0"><a class="btn btn--primary btn--small" href="${outUrl}" download="ncw-studio-export.${ext}">Download export (${(blob.size / 1048576).toFixed(1)} MB)</a></p>`;
      status.textContent = "Export ready below.";
      toast("Video exported — download below the player");
    };
    const tick = () => {
      if (!recording) return;
      const cur = ctx.values();
      if (isVideo && mediaEl) {
        drawFrame(1);
        const endAt = num(cur.end, 0);
        if (mediaEl.ended || (endAt > 0 && mediaEl.currentTime >= endAt)) { stopExport(); return; }
      } else {
        const dur = Math.max(2, num(cur.end, 6));
        const t = (performance.now() - recStart) / 1000;
        if (t >= dur) { stopExport(); return; }
        drawFrame(1 + 0.16 * (t / dur));
      }
      raf = requestAnimationFrame(tick);
    };
    const startExport = () => {
      const mime = ncwPickMime();
      if (!mime || typeof MediaRecorder === "undefined" || !canvas.captureStream) { status.textContent = "This browser cannot record video exports (needs Chrome/Edge/Firefox)."; return; }
      const cur = ctx.values();
      const ratio = String(cur.ratio || "source");
      let W = 1280, H = 720;
      if (ratio === "9:16") { W = 720; H = 1280; }
      else if (ratio === "1:1") { W = 960; H = 960; }
      else if (ratio === "4:5") { W = 1024; H = 1280; }
      else if (ratio === "source" && mediaEl) {
        const sr = (mediaEl.videoWidth || 16) / (mediaEl.videoHeight || 9);
        W = 1280; H = Math.round(1280 / sr / 2) * 2;
      }
      canvas.width = W; canvas.height = H;
      const stream = canvas.captureStream(30);
      if (isVideo && mediaEl && !cur.mute && !audioSourceDone) {
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) {
            audioCtxRef = new AC();
            const srcNode = audioCtxRef.createMediaElementSource(mediaEl);
            const dest = audioCtxRef.createMediaStreamDestination();
            srcNode.connect(dest); srcNode.connect(audioCtxRef.destination);
            const track = dest.stream.getAudioTracks()[0];
            if (track) stream.addTrack(track);
            audioSourceDone = true;
          }
        } catch (e) { /* silent export fallback */ }
      }
      chunks = [];
      try { recording = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 }); }
      catch (e) { status.textContent = "Recorder failed to start in this browser."; return; }
      recording.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      recording.onstop = finish;
      recStart = performance.now();
      recording.start(250);
      exportBtn.disabled = true; exportBtn.textContent = "Recording…";
      stopBtn.disabled = false;
      status.textContent = isVideo ? "Recording export — the video plays through your trim in real time." : "Recording photo zoom…";
      if (isVideo) {
        mediaEl.playbackRate = num(cur.speed, 1) || 1;
        const st = Math.max(0, num(cur.start, 0));
        const tryPlay = () => {
          const onFail = () => { try { mediaEl.muted = true; } catch (e) { /* noop */ } const p2 = mediaEl.play(); if (p2 && p2.catch) p2.catch(() => {}); if (status) status.textContent = "Browser blocked sound during recording — exporting silent video (frames still record)."; };
          try { const pr = mediaEl.play(); if (pr && pr.catch) pr.catch(onFail); } catch (e) { onFail(); }
        };
        const begin = () => {
          if (Math.abs((mediaEl.currentTime || 0) - st) < 0.05 && mediaEl.readyState >= 2) { tryPlay(); return; }
          mediaEl.addEventListener("seeked", tryPlay, { once: true });
          try { mediaEl.currentTime = st; } catch (e) { tryPlay(); }
        };
        if (mediaEl.readyState >= 1) begin(); else mediaEl.addEventListener("loadedmetadata", begin, { once: true });
      }
      tick();
    };
    exportBtn.addEventListener("click", startExport);
    stopBtn.addEventListener("click", stopExport);
    ctx.cleanup.push(() => { cancelAnimationFrame(raf); if (recording) { try { recording.stop(); } catch (e) { /* noop */ } } if (audioCtxRef) { try { audioCtxRef.close(); } catch (e) { /* noop */ } } });
    const onReady = () => {
      mediaReady = true;
      const cur = ctx.values();
      const ratio = String(cur.ratio || "source");
      if (ratio === "9:16") { canvas.width = 720; canvas.height = 1280; }
      else if (ratio === "1:1") { canvas.width = 960; canvas.height = 960; }
      else if (ratio === "4:5") { canvas.width = 1024; canvas.height = 1280; }
      else if (ratio === "16:9") { canvas.width = 1280; canvas.height = 720; }
      else { const sr = (mediaEl.videoWidth || mediaEl.naturalWidth || 16) / (mediaEl.videoHeight || mediaEl.naturalHeight || 9); canvas.width = 1280; canvas.height = Math.max(2, Math.round(1280 / sr / 2) * 2); }
      drawFrame(isVideo ? 1 : 1.06);
      status.textContent = isVideo ? `Loaded ${Math.round(mediaEl.videoWidth || 0)}×${Math.round(mediaEl.videoHeight || 0)} · set trim/filter then Export.` : "Photo loaded — Ken Burns zoom applies on export.";
    };
    if (isVideo) {
      const vid = document.createElement("video");
      vid.controls = true; vid.playsInline = true; vid.preload = "metadata";
      vid.src = url;
      vid.style.cssText = "position:absolute;inset:auto;width:1px;height:1px;opacity:0;pointer-events:none";
      vid.addEventListener("loadedmetadata", onReady);
      vid.addEventListener("error", () => { status.textContent = "Could not read that video file in this browser."; });
      vid.addEventListener("loadeddata", () => drawFrame(1));
      vid.addEventListener("seeked", () => drawFrame(1));
      stage.appendChild(vid);
      mediaEl = vid;
    } else {
      const img = new Image();
      img.alt = "";
      img.style.cssText = "position:absolute;inset:auto;width:1px;height:1px;opacity:0;pointer-events:none";
      img.addEventListener("load", onReady);
      img.addEventListener("error", () => { status.textContent = "Could not read that image file."; });
      img.src = url;
      stage.appendChild(img);
      mediaEl = img;
    }
  } catch (e) {
    try { host.innerHTML = `<p style="margin:0">Studio could not start (${esc(e.message || "error")}). Try a Chrome/Edge/Firefox browser with an MP4/WebM file.</p>`; } catch (err) { /* noop */ }
  }
  };
  const tryInitStudio = () => { const el = $("[data-ncw-studio]", ctx.outputEl); if (el && !el.dataset.ncwInit) { el.dataset.ncwInit = "1"; initStudio(el); } };
  tryInitStudio();
  if (typeof MutationObserver !== "undefined") { const obs = new MutationObserver(tryInitStudio); obs.observe(ctx.outputEl, { childList: true }); ctx.cleanup.push(() => obs.disconnect()); }
} });

T("Faceless Video Maker — Script to Scenes + Voice", "creator", "Faceless workflow: paste a script → timed scenes, hook check, browser voice preview, SRT captions and a scene-text video export — free in your browser.", [
  FIELD.textarea("script", "Your script (one scene per line)", "STOP scrolling — your clinic is losing patients every single day.\nHere is the one reel system we install for clinics in 7 days.\nReal footage. Real Hindi captions. Zero medical claims.\nWatch till the end — the offer is in the last frame.\nSend us your raw clips today. We return the finished reel in 48 hours.", { rows: 6 }),
  FIELD.select("layout", "Scene layout", "brand", [["brand", "Brand gradient (violet → magenta)"], ["dark", "Dark studio"], ["light", "Minimal light"], ["bold", "Bold centre"]]),
  FIELD.file("image", "Background photo for all scenes (optional)"),
  FIELD.select("lang", "Voice preview language", "en-IN", [["en-IN", "English (India)"], ["en-US", "English (US)"], ["hi-IN", "Hindi (India)"]]),
  FIELD.range("rate", "Voice speed", 100, { min: 70, max: 140 })
], async (v) => {
  const rawLines = String(v.script || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const scenes = [];
  for (const line of rawLines) {
    const sents = line.match(/[^.!?]+[.!?]+["'”’)]*\s*|[^.!?]+$/g) || [line];
    let buf = "";
    for (const snt of sents) {
      if ((buf + " " + snt).trim().split(/\s+/).filter(Boolean).length > 26 && buf) { scenes.push(buf.trim()); buf = snt.trim(); }
      else buf = (buf + " " + snt).trim();
    }
    if (buf) scenes.push(buf);
  }
  const list = (scenes.length ? scenes : ["Your script is empty — add a few lines above."]).slice(0, 24);
  const wps = 2.5 * (num(v.rate, 100) / 100);
  let cursor = 0;
  const timed = list.map((text, i) => {
    const words = text.split(/\s+/).filter(Boolean).length;
    const dur = Math.max(1.6, words / wps + 0.5);
    const start = cursor; cursor += dur;
    return { n: i + 1, text, words, dur, start, end: cursor };
  });
  const tc = (s) => { const m = Math.floor(s / 60), ss2 = Math.floor(s % 60), ms = Math.floor((s % 1) * 1000); return `${String(m).padStart(2, "0")}:${String(ss2).padStart(2, "0")},${String(ms).padStart(3, "0")}`; };
  const srt = timed.map((sc, i) => `${i + 1}\n00:${tc(sc.start)} --> 00:${tc(sc.end)}\n${sc.text}`).join("\n\n");
  const hook = timed[0] ? timed[0].text : "";
  const hookScore = hook ? clamp(Math.round(10 - Math.max(0, hook.split(/\s+/).length - 9) * 0.7 + (/!|\d|stop|wait|secret|mistake|sach|galti/i.test(hook) ? 2 : 0)), 3, 10) : 0;
  const img = v.image instanceof File ? await loadImageFile(v.image).catch(() => null) : null;
  if (img) setTimeout(() => URL.revokeObjectURL(img.url), 20000);
  const drawScene = (cv, sc) => {
    const x = cv.getContext("2d"); const W = cv.width, H = cv.height;
    if (img) {
      ncwDrawCover(x, img.img, W, H, 1.05);
      x.fillStyle = "rgba(5,6,12,.58)"; x.fillRect(0, 0, W, H);
    } else if (v.layout === "light") {
      x.fillStyle = "#F4F3EE"; x.fillRect(0, 0, W, H);
    } else if (v.layout === "dark") {
      x.fillStyle = "#0B0D0B"; x.fillRect(0, 0, W, H);
    } else {
      const g = x.createLinearGradient(0, 0, W, H);
      if (v.layout === "bold") { g.addColorStop(0, "#0B0D0B"); g.addColorStop(1, "#1A0B2E"); }
      else { g.addColorStop(0, "#3B42DD"); g.addColorStop(.55, "#7318E0"); g.addColorStop(1, "#C026D3"); }
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    }
    const ink = v.layout === "light" && !img ? "#14151A" : "#FFFFFF";
    x.textAlign = "center";
    x.font = `700 ${Math.round(W * 0.021)}px JetBrains Mono, monospace`;
    x.fillStyle = ink === "#14151A" ? "rgba(20,21,26,.6)" : "rgba(255,255,255,.75)";
    x.fillText(`SCENE ${sc.n} · ${sc.dur.toFixed(1)}s`, W / 2, H * 0.16);
    x.font = `800 ${Math.round(W * 0.072)}px Sora, sans-serif`;
    x.fillStyle = ink;
    x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 12;
    const lines = ncwWrapText(x, sc.text, W * 0.84).slice(0, 6);
    const lh = Math.round(W * 0.072) * 1.22;
    let y = H / 2 - (lines.length - 1) * lh / 2;
    lines.forEach((ln) => { x.fillText(ln, W / 2, y); y += lh; });
    x.shadowBlur = 0;
    x.fillStyle = "rgba(158,91,255,.9)";
    x.fillRect(W * 0.08, H * 0.93, (W * 0.84) * ((sc.end) / Math.max(1, cursor)), 6);
  };
  const preview = document.createElement("canvas");
  preview.width = 540; preview.height = 960;
  drawScene(preview, timed[0]);
  const table = `<div class="ncw-table-wrap"><table class="ncw-table"><thead><tr><th>#</th><th>Scene (voiceover)</th><th>Time</th><th>Dur</th><th></th></tr></thead><tbody>${timed.map((sc) => `<tr><td>${sc.n}</td><td style="text-align:left">${esc(sc.text)}</td><td style="white-space:nowrap;font-size:12px">${tc(sc.start).slice(0, 8)}–${tc(sc.end).slice(0, 8)}</td><td>${sc.dur.toFixed(1)}s</td><td><button type="button" class="btn btn--tonal btn--small" data-faceless-tts="${sc.n - 1}">▶ Voice</button></td></tr>`).join("")}</tbody></table></div>`;
  const html = `
    <p style="margin:0 0 6px"><strong>${timed.length} scenes</strong> · total <strong>~${Math.round(cursor)}s</strong> at ${wps.toFixed(1)} words/sec · hook score <strong>${hookScore}/10</strong>${hookScore < 6 ? " — front-load a number, a warning or a promise in scene 1" : " — strong opening line"}</p>
    <div data-faceless-host>
      <canvas class="ncw-canvas" width="540" height="960" data-source-canvas style="max-width:320px"></canvas>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">
        <button type="button" class="btn btn--primary btn--small" data-faceless-playall>▶ Play full voiceover</button>
        <button type="button" class="btn btn--tonal btn--small" data-faceless-stop>■ Stop voice</button>
        <button type="button" class="btn btn--tonal btn--small" data-faceless-export>Export scenes video (WebM)</button>
      </div>
      <div data-faceless-result></div>
      ${table}
      <p style="font-size:12px;opacity:.65;margin-top:8px">Scene-video export renders your text scenes in real time (silent — add the voiceover recording or music in any editor). SRT can be uploaded to YouTube/Instagram as captions.</p>
    </div>`;
  const report = timed.map((sc) => `SCENE ${sc.n} [${tc(sc.start).slice(0, 8)} - ${tc(sc.end).slice(0, 8)}]\n${sc.text}`).join("\n\n");
  return {
    text: `FACELESS VIDEO — ${timed.length} SCENES · ~${Math.round(cursor)}s\n\n${report}\n\nHOOK SCORE: ${hookScore}/10`,
    html, canvas: preview,
    actions: [
      { label: "Copy storyboard", run: () => copyText(report, "Storyboard copied") },
      { label: "Download SRT captions", run: () => downloadText("faceless-captions.srt", srt) },
      { label: "Download shot list .txt", run: () => downloadText("faceless-scenes.txt", report) }
    ]
  };
}, { live: false, keywords: "faceless video script to video scenes storyboard voiceover tts captions srt zebracat fluxnote text to video youtube shorts maker no login", mount(root, ctx) {
  const initFaceless = (host) => {
  try {
    const speak = (text) => {
      if (!("speechSynthesis" in window)) { toast("Voice preview needs a browser with speech synthesis (Chrome/Edge)."); return; }
      try {
        speechSynthesis.cancel();
        const cur = ctx.values();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = String(cur.lang || "en-IN");
        u.rate = clamp(num(cur.rate, 100) / 100, 0.6, 1.6);
        speechSynthesis.speak(u);
      } catch (e) { toast("Voice preview failed in this browser."); }
    };
    host.addEventListener("click", (e) => {
      const ttsBtn = e.target.closest("[data-faceless-tts]");
      if (ttsBtn) {
        const rows = $$("[data-faceless-tts]", host);
        const idx = rows.indexOf(ttsBtn);
        const cell = ttsBtn.closest("tr")?.querySelectorAll("td")[1];
        if (cell) speak(cell.textContent);
        return;
      }
      if (e.target.closest("[data-faceless-stop]")) { try { speechSynthesis.cancel(); } catch (err) { /* noop */ } return; }
      if (e.target.closest("[data-faceless-playall]")) {
        const lines = $$("[data-faceless-tts]", host).map((b) => b.closest("tr")?.querySelectorAll("td")[1]?.textContent || "").filter(Boolean);
        if (lines.length) speak(lines.join(" "));
        return;
      }
      const expBtn = e.target.closest("[data-faceless-export]");
      if (!expBtn) return;
      const mime = ncwPickMime();
      const cv = host.querySelector("[data-source-canvas]");
      if (!mime || !cv) { toast("Video export needs Chrome/Edge/Firefox recording support."); return; }
      const rows = $$("[data-faceless-tts]", host).map((b) => b.closest("tr")?.querySelectorAll("td")[1]?.textContent || "").filter(Boolean);
      if (!rows.length) return;
      const wps = 2.5 * (num(ctx.values().rate, 100) / 100);
      const durs = rows.map((t) => Math.max(1.6, t.split(/\s+/).filter(Boolean).length / wps + 0.5));
      const total = durs.reduce((a, b) => a + b, 0);
      /* button stays enabled: a second tap stops the recording early */
      const stream = cv.captureStream(30);
      let rec = null;
      try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 }); } catch (err) { expBtn.disabled = false; toast("Recorder failed to start."); return; }
      const chunks = [];
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
      rec.onstop = () => {
        expBtn.disabled = false; expBtn.textContent = "Export scenes video (WebM)";
        const blob = new Blob(chunks, { type: mime });
        const url = URL.createObjectURL(blob);
        ctx.cleanup.push(() => URL.revokeObjectURL(url));
        const box = $("[data-faceless-result]", host);
        if (box) box.innerHTML = `<video controls playsinline src="${url}" style="max-width:360px;width:100%;border-radius:12px"></video><p style="margin:8px 0 0"><a class="btn btn--primary btn--small" href="${url}" download="faceless-scenes.webm">Download scenes video (${(blob.size / 1048576).toFixed(1)} MB)</a></p>`;
        toast("Scenes video exported");
      };
      const drawAt = (t) => {
        let acc = 0, idx = 0;
        while (idx < durs.length - 1 && t > acc + durs[idx]) { acc += durs[idx]; idx++; }
        const x = cv.getContext("2d");
        const W = cv.width, H = cv.height;
        x.fillStyle = "#14101F"; x.fillRect(0, 0, W, H);
        const g = x.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, "#3B42DD"); g.addColorStop(.55, "#7318E0"); g.addColorStop(1, "#C026D3");
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.textAlign = "center";
        x.font = `700 ${Math.round(W * 0.032)}px JetBrains Mono, monospace`;
        x.fillStyle = "rgba(255,255,255,.75)";
        x.fillText(`SCENE ${idx + 1} / ${rows.length}`, W / 2, H * 0.18);
        x.font = `800 ${Math.round(W * 0.078)}px Sora, sans-serif`;
        x.fillStyle = "#FFFFFF";
        x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = 12;
        const lines = ncwWrapText(x, rows[idx], W * 0.84).slice(0, 6);
        const lh = Math.round(W * 0.078) * 1.22;
        let y = H / 2 - (lines.length - 1) * lh / 2;
        lines.forEach((ln) => { x.fillText(ln, W / 2, y); y += lh; });
        x.shadowBlur = 0;
        x.fillStyle = "rgba(255,255,255,.35)"; x.fillRect(W * 0.08, H * 0.93, W * 0.84, 6);
        x.fillStyle = "#9E5BFF";
        x.fillRect(W * 0.08, H * 0.93, W * 0.84 * Math.min(1, t / total), 6);
      };
      const t0 = performance.now();
      rec.start(250);
      expBtn.textContent = "Recording scenes… tap again to stop early";
      const step = () => {
        const t = (performance.now() - t0) / 1000;
        drawAt(t);
        if (t >= total) { try { rec.stop(); } catch (err) { /* noop */ } return; }
        requestAnimationFrame(step);
      };
      const stopOnce = () => { if (rec && rec.state !== "inactive") { try { rec.stop(); } catch (err) { /* noop */ } } };
      expBtn.onclick = stopOnce;
      step();
    });
  } catch (e) { /* mount is best-effort; text report already shown */ }
  };
  const tryInitFaceless = () => { const el = $("[data-faceless-host]", ctx.outputEl); if (el && !el.dataset.ncwInit) { el.dataset.ncwInit = "1"; initFaceless(el); } };
  tryInitFaceless();
  if (typeof MutationObserver !== "undefined") { const obs = new MutationObserver(tryInitFaceless); obs.observe(ctx.outputEl, { childList: true }); ctx.cleanup.push(() => obs.disconnect()); }
} });

T("Shorts Clip Maker — Long Video to 9:16 Clips", "creator", "Long-to-shorts in your browser: load a video, mark clip ranges with captions, preview the 9:16 reframe and export WebM or the clip list (EDL).", [
  FIELD.file("video", "Long video file", "video/*"),
  FIELD.select("dur", "Clip length preset", "30", [["15", "15 seconds"], ["30", "30 seconds"], ["45", "45 seconds"], ["60", "60 seconds"]]),
  FIELD.range("focusX", "Reframe focal point X", 50, { min: 0, max: 100 }),
  FIELD.text("caption", "Caption for the next clip (optional)", ""),
  FIELD.select("filter", "Filter", "none", [["none", "None"], ["vivid", "Vivid"], ["warm", "Warm"]])
], (v) => ({
  text: "Load a long video, press Run, play/scrub to a moment, then 'Mark clip' to save ranges. Export renders one clip at a time in 9:16 (or chosen frame) with your caption burned in.",
  html: `<div data-ncw-clips><p style="margin:0;font-size:13px;opacity:.8">Select a long video above and press Run to start clipping. Nothing is uploaded.</p></div>`
}), { live: false, keywords: "long video to shorts clip maker 9:16 reframe vertical crop captions podcast clips wayin chatcut clip studio shorts maker free", mount(root, ctx) {
  const initClips = (host) => {
  try {
    const vals = ctx.values();
    const file = vals.video?.[0] || vals.video;
    if (!(file instanceof File)) { host.innerHTML = `<p style="margin:0">Select a <strong>long video</strong> above and press Run. Nothing is uploaded.</p>`; return; }
    const url = URL.createObjectURL(file);
    ctx.cleanup.push(() => URL.revokeObjectURL(url));
    const clips = [];
    host.innerHTML = `
      <div style="display:grid;grid-template-columns:minmax(0,1fr) 230px;gap:14px;align-items:start;max-width:760px">
        <div>
          <video controls playsinline preload="metadata" data-clip-video style="width:100%;border-radius:12px;background:#000"></video>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button type="button" class="btn btn--primary btn--small" data-clip-mark>+ Mark clip here (<span data-clip-dur-label>30</span>s)</button>
            <button type="button" class="btn btn--tonal btn--small" data-clip-export>Export marked clip</button>
            <button type="button" class="btn btn--tonal btn--small" data-clip-edl>Download clip list</button>
          </div>
          <p data-clip-status style="font-size:12px;opacity:.75;margin:8px 0 0"></p>
          <div data-clip-result></div>
        </div>
        <div>
          <canvas data-clip-preview width="270" height="480" style="width:100%;border-radius:12px;border:1px solid rgba(128,128,128,.35)"></canvas>
          <div data-clip-list style="margin-top:10px;font-size:13px"></div>
        </div>
      </div>`;
    const video = $("[data-clip-video]", host);
    const preview = $("[data-clip-preview]", host);
    const pctx = preview.getContext("2d");
    const listEl = $("[data-clip-list]", host);
    const status = $("[data-clip-status]", host);
    const result = $("[data-clip-result]", host);
    video.src = url;
    const fmtT = (s) => { const m = Math.floor(s / 60), ss2 = Math.floor(s % 60); return `${String(m).padStart(2, "0")}:${String(ss2).padStart(2, "0")}`; };
    const drawPreview = () => {
      if (!video.videoWidth) return;
      const cur = ctx.values();
      pctx.save();
      pctx.fillStyle = "#000"; pctx.fillRect(0, 0, preview.width, preview.height);
      pctx.filter = NCW_FILTERS[cur.filter] || "";
      const focusX = num(cur.focusX, 50) / 100;
      ncwDrawCover(pctx, video, preview.width, preview.height, 1, focusX, 0.42);
      pctx.restore();
      const cap = String(cur.caption || "").trim();
      if (cap) {
        pctx.font = "700 21px Sora, sans-serif"; pctx.textAlign = "center";
        const lines = ncwWrapText(pctx, cap, preview.width * 0.82).slice(0, 2);
        const lh = 27;
        const bw = Math.min(preview.width * 0.92, Math.max(...lines.map((l) => pctx.measureText(l).width)) + 28);
        const bh = lines.length * lh + 16;
        pctx.fillStyle = "rgba(0,0,0,.58)";
        pctx.beginPath();
        if (pctx.roundRect) pctx.roundRect((preview.width - bw) / 2, preview.height - bh - 22, bw, bh, 10); else pctx.rect((preview.width - bw) / 2, preview.height - bh - 22, bw, bh);
        pctx.fill();
        pctx.fillStyle = "#FFFFFF";
        lines.forEach((ln, i) => pctx.fillText(ln, preview.width / 2, preview.height - bh - 22 + 26 + i * lh));
      }
    };
    let raf = 0;
    const loop = () => { drawPreview(); raf = requestAnimationFrame(loop); };
    video.addEventListener("loadedmetadata", () => { status.textContent = `Loaded · duration ${fmtT(video.duration || 0)} — scrub to a moment and Mark clip.`; loop(); });
    video.addEventListener("error", () => { status.textContent = "Could not read that video in this browser."; });
    ctx.cleanup.push(() => cancelAnimationFrame(raf));
    const renderList = () => {
      listEl.innerHTML = clips.length
        ? `<strong>Clips (${clips.length})</strong>` + clips.map((c, i) => `<div style="border:1px solid rgba(128,128,128,.3);border-radius:8px;padding:7px 9px;margin-top:7px">#${i + 1} · ${fmtT(c.start)}–${fmtT(c.end)} <span style="opacity:.65">(${c.dur}s)${c.caption ? " · “" + esc(c.caption) + "”" : ""}</span></div>`).join("")
        : `<span style="opacity:.7">No clips marked yet — play to a moment and press Mark clip.</span>`;
      const dl = $("[data-clip-dur-label]", host);
      if (dl) dl.textContent = String(ctx.values().dur || 30);
    };
    renderList();
    let recorder = null;
    host.addEventListener("click", (e) => {
      if (e.target.closest("[data-clip-mark]")) {
        const cur = ctx.values();
        const dur = Math.max(3, num(cur.dur, 30));
        const start = clamp(video.currentTime || 0, 0, Math.max(0, (video.duration || dur) - 1));
        const end = Math.min(video.duration || start + dur, start + dur);
        clips.push({ start, end, dur: Math.round(end - start), caption: String(cur.caption || "").trim() });
        renderList();
        toast(`Clip ${clips.length} marked at ${fmtT(start)}`);
        return;
      }
      if (e.target.closest("[data-clip-edl]")) {
        if (!clips.length) { toast("Mark at least one clip first."); return; }
        const txt = clips.map((c, i) => `CLIP ${i + 1}  ${fmtT(c.start)} --> ${fmtT(c.end)}  (${c.start.toFixed(1)}s - ${c.end.toFixed(1)}s)${c.caption ? "\nCaption: " + c.caption : ""}`).join("\n\n");
        downloadText("shorts-clips.txt", "NCW SHORTS CLIP LIST\n\n" + txt + "\n");
        return;
      }
      if (e.target.closest("[data-clip-export]")) {
        const clip = clips[clips.length - 1];
        if (!clip) { toast("Mark a clip first — the last marked clip is exported."); return; }
        const mime = ncwPickMime();
        if (!mime) { toast("Export recording needs Chrome/Edge/Firefox."); return; }
        const cv = document.createElement("canvas");
        cv.width = 720; cv.height = 1280;
        const x2 = cv.getContext("2d");
        const stream = cv.captureStream(30);
        const chunks = [];
        try { recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 }); }
        catch (err) { toast("Recorder failed to start."); return; }
        recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mime });
          const outUrl = URL.createObjectURL(blob);
          ctx.cleanup.push(() => URL.revokeObjectURL(outUrl));
          result.innerHTML = `<video controls playsinline src="${outUrl}" style="max-width:320px;width:100%;border-radius:12px;margin-top:10px"></video><p style="margin:8px 0 0"><a class="btn btn--primary btn--small" href="${outUrl}" download="ncw-clip-${fmtT(clip.start).replace(":", "")}.webm">Download clip (${(blob.size / 1048576).toFixed(1)} MB)</a></p>`;
          status.textContent = "Clip exported below.";
          toast("Clip exported");
        };
        const drawClip = () => {
          const cur = ctx.values();
          x2.save();
          x2.fillStyle = "#000"; x2.fillRect(0, 0, cv.width, cv.height);
          x2.filter = NCW_FILTERS[cur.filter] || "";
          ncwDrawCover(x2, video, cv.width, cv.height, 1, num(cur.focusX, 50) / 100, 0.42);
          x2.restore();
          if (clip.caption) {
            x2.font = "700 34px Sora, sans-serif"; x2.textAlign = "center";
            const lines = ncwWrapText(x2, clip.caption, cv.width * 0.82).slice(0, 2);
            const lh = 44;
            const bw = Math.min(cv.width * 0.92, Math.max(...lines.map((l) => x2.measureText(l).width)) + 44);
            const bh = lines.length * lh + 24;
            x2.fillStyle = "rgba(0,0,0,.58)";
            x2.beginPath();
            if (x2.roundRect) x2.roundRect((cv.width - bw) / 2, cv.height - bh - 36, bw, bh, 14); else x2.rect((cv.width - bw) / 2, cv.height - bh - 36, bw, bh);
            x2.fill();
            x2.fillStyle = "#FFFFFF";
            lines.forEach((ln, i) => x2.fillText(ln, cv.width / 2, cv.height - bh - 36 + 40 + i * lh));
          }
        };
        let clipLastT = -1, clipStallMs = 0, clipLastNow = performance.now(), clipT0 = performance.now();
        const stepC = () => {
          drawClip();
          if (video.currentTime >= clip.end || video.ended) { try { recorder.stop(); } catch (err) { /* noop */ } video.pause(); return; }
          const now = performance.now();
          if (Math.abs(video.currentTime - clipLastT) < 0.001 && video.paused) {
            clipStallMs += now - clipLastNow;
            if (clipStallMs > 1800) {
              clipStallMs = 0;
              const pr = video.play();
              if (pr && pr.catch) pr.catch(() => {});
              if (now - clipT0 > 9000) { try { recorder.stop(); } catch (err) { /* noop */ } return; }
            }
          } else { clipStallMs = 0; clipLastT = video.currentTime; }
          clipLastNow = now;
          requestAnimationFrame(stepC);
        };
        recorder.start(250);
        status.textContent = `Exporting clip ${fmtT(clip.start)}–${fmtT(clip.end)} in real time…`;
        const begin = () => {
          const tryPlay = () => {
            const onFail = () => { try { video.muted = true; } catch (e) { /* noop */ } const p2 = video.play(); if (p2 && p2.catch) p2.catch(() => {}); };
            try { const pr = video.play(); if (pr && pr.catch) pr.catch(onFail); } catch (e) { onFail(); }
            stepC();
          };
          if (Math.abs((video.currentTime || 0) - clip.start) < 0.05 && video.readyState >= 2) { tryPlay(); return; }
          video.addEventListener("seeked", tryPlay, { once: true });
          try { video.currentTime = clip.start; } catch (err) { tryPlay(); }
        };
        if (video.readyState >= 1) begin(); else video.addEventListener("loadedmetadata", begin, { once: true });
      }
    });
  } catch (e) {
    try { host.innerHTML = `<p style="margin:0">Clip maker could not start (${esc(e.message || "error")}). Try Chrome/Edge/Firefox with an MP4/WebM file.</p>`; } catch (err) { /* noop */ }
  }
  };
  const tryInitClips = () => { const el = $("[data-ncw-clips]", ctx.outputEl); if (el && !el.dataset.ncwInit) { el.dataset.ncwInit = "1"; initClips(el); } };
  tryInitClips();
  if (typeof MutationObserver !== "undefined") { const obs = new MutationObserver(tryInitClips); obs.observe(ctx.outputEl, { childList: true }); ctx.cleanup.push(() => obs.disconnect()); }
} });

T("Story & Reel Template Studio — 9:16", "creator", "Story maker: 1080×1920 templates (Sale, Quote, Clinic Offer, Fitness, Minimal), your photo or brand gradient, headline, CTA and progress bars — export PNG.", [
  FIELD.file("image", "Background photo (optional)"),
  FIELD.select("template", "Template", "sale", [["sale", "Bold Sale"], ["quote", "Minimal Quote"], ["clinic", "Clinic Offer"], ["fitness", "Fitness Dark"], ["festival", "Festival Glow"]]),
  FIELD.text("headline", "Headline", "50% OFF THIS WEEK"),
  FIELD.text("subhead", "Subhead", "Walk-ins welcome · Hisar"),
  FIELD.text("cta", "CTA pill text", "Book on WhatsApp"),
  FIELD.text("handle", "@handle shown on the story", "@yourbrand"),
  FIELD.color("accent", "Accent colour", "#9E5BFF")
], async (v) => {
  const W = 720, H = 1280;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  const TPL = {
    sale: { bg: ["#7318E0", "#C026D3"], ink: "#FFFFFF", align: "center", deco: "burst" },
    quote: { bg: ["#F4F3EE", "#E9E7DE"], ink: "#14151A", align: "center", deco: "quote" },
    clinic: { bg: ["#0B2A3C", "#0E4D5C"], ink: "#FFFFFF", align: "left", deco: "cross" },
    fitness: { bg: ["#0B0D0B", "#232323"], ink: "#FFFFFF", align: "left", deco: "bars" },
    festival: { bg: ["#2A0A3D", "#7318E0"], ink: "#FFE9F6", align: "center", deco: "dots" }
  };
  const t = TPL[v.template] || TPL.sale;
  const imgFile = v.image?.[0] || v.image;
  if (imgFile instanceof File) {
    try {
      const { img, url } = await loadImageFile(imgFile);
      ncwDrawCover(x, img, W, H, 1.06);
      const sh = x.createLinearGradient(0, H * 0.35, 0, H);
      sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.78)");
      x.fillStyle = sh; x.fillRect(0, 0, W, H);
      setTimeout(() => URL.revokeObjectURL(url), 8000);
    } catch (e) { /* fall through to gradient */ }
  }
  if (!(imgFile instanceof File)) {
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, t.bg[0]); g.addColorStop(1, t.bg[1]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  // story UI chrome: progress segments + handle row
  x.fillStyle = "rgba(255,255,255,.35)";
  for (let i = 0; i < 3; i++) { x.beginPath(); if (x.roundRect) x.roundRect(36 + i * 52, 30, 44, 4, 2); else x.rect(36 + i * 52, 30, 44, 4); x.fill(); }
  x.fillStyle = t.ink; x.globalAlpha = 0.92; x.textAlign = "left";
  x.font = "700 26px Sora, sans-serif";
  x.fillText(String(v.handle || "@yourbrand").slice(0, 32), 36, 82);
  x.globalAlpha = 1;
  // decoration
  x.save();
  x.fillStyle = String(v.accent || "#9E5BFF");
  if (t.deco === "burst") {
    x.beginPath(); x.arc(W / 2, H * 0.34, 150, 0, Math.PI * 2); x.globalAlpha = 0.22; x.fill(); x.globalAlpha = 1;
    x.beginPath(); x.arc(W / 2, H * 0.34, 104, 0, Math.PI * 2); x.globalAlpha = 0.28; x.fill(); x.globalAlpha = 1;
  } else if (t.deco === "bars") {
    x.globalAlpha = 0.85;
    [0.42, 0.5, 0.58].forEach((yy, i) => x.fillRect(56, H * yy, 90 - i * 18, 10));
    x.globalAlpha = 1;
  } else if (t.deco === "dots") {
    x.globalAlpha = 0.5;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { x.beginPath(); x.arc(W * 0.18 + c * 54, H * 0.16 + r * 40, 5, 0, Math.PI * 2); x.fill(); }
    x.globalAlpha = 1;
  } else if (t.deco === "cross") {
    x.globalAlpha = 0.9;
    x.fillRect(W * 0.12, H * 0.2, 54, 18); x.fillRect(W * 0.12 + 18, H * 0.2 - 18, 18, 54);
    x.globalAlpha = 1;
  }
  x.restore();
  // headline block
  const alignC = t.align === "center";
  const tx = alignC ? W / 2 : 56;
  x.textAlign = alignC ? "center" : "left";
  x.fillStyle = t.ink;
  x.font = "800 74px Sora, sans-serif";
  const headLines = ncwWrapText(x, String(v.headline || "Your headline").toUpperCase(), W * (alignC ? 0.84 : 0.86)).slice(0, 4);
  const lh = 88;
  let hy = H * 0.62 - (headLines.length - 1) * lh / 2;
  headLines.forEach((ln) => { x.fillText(ln, tx, hy); hy += lh; });
  x.font = "500 34px Sora, sans-serif";
  x.globalAlpha = 0.88;
  const subLines = ncwWrapText(x, String(v.subhead || ""), W * 0.8).slice(0, 2);
  let sy = hy + 26;
  subLines.forEach((ln) => { x.fillText(ln, tx, sy); sy += 46; });
  x.globalAlpha = 1;
  // CTA pill
  const cta = String(v.cta || "Book on WhatsApp").trim();
  if (cta) {
    x.font = "800 32px Sora, sans-serif";
    const bw = Math.min(W * 0.86, x.measureText(cta).width + 64);
    const bx = alignC ? (W - bw) / 2 : 56;
    const by = Math.min(H * 0.9, sy + 42);
    x.fillStyle = String(v.accent || "#9E5BFF");
    x.beginPath();
    if (x.roundRect) x.roundRect(bx, by, bw, 68, 34); else x.rect(bx, by, bw, 68);
    x.fill();
    x.fillStyle = "#FFFFFF"; x.textAlign = "center";
    x.fillText(cta, bx + bw / 2, by + 45);
  }
  return {
    text: `Story template "${v.template}" rendered at 720×1280. Change the photo, headline or accent and press Run again for a new version.`,
    html: `<canvas class="ncw-canvas" width="${W}" height="${H}" data-source-canvas style="max-width:360px"></canvas><p style="font-size:12px;opacity:.65;margin-top:8px">1080×1920-export feel, rendered at 720×1280 for speed. Story-safe: headline sits in the lower-middle safe zone.</p>`,
    canvas: cv,
    actions: [{ label: "Download story PNG", run: () => canvasDownload(cv, `ncw-story-${slugify(v.template || "story")}.png`) }]
  };
}, { keywords: "story maker reels template 9:16 instories instagram story post template headline cta sale clinic fitness festival free" });

T("Headshot Studio — Pro Portraits From Your Photo", "image", "Headshot studio: upload a portrait, cut the plain background, reframe head-and-shoulders, enhance light and colour, seat on a studio backdrop — export PNG.", [
  FIELD.file("image", "Portrait photo"),
  FIELD.select("bg", "Backdrop", "gradient", [["blur", "Blurred original"], ["white", "Studio white"], ["gradient", "Brand gradient"], ["navy", "Deep navy"], ["warm", "Warm grey"]]),
  FIELD.select("size", "Crop", "square", [["square", "Square 1:1 — LinkedIn / DP"], ["portrait", "Portrait 4:5"], ["wide", "Wide 16:9 — banner"]]),
  FIELD.range("bright", "Brightness %", 6, { min: -30, max: 50 }),
  FIELD.range("contrast", "Contrast %", 10, { min: -30, max: 60 }),
  FIELD.range("saturate", "Saturation %", 8, { min: -40, max: 80 })
], async (v) => {
  const src = await imageCanvas(v.image?.[0] || v.image, 1100);
  const dims = { square: [1080, 1080], portrait: [1080, 1350], wide: [1280, 720] };
  const [W, H] = dims[v.size] || dims.square;
  const out = document.createElement("canvas"); out.width = W; out.height = H;
  const ctx = out.getContext("2d");
  // background layer
  if (v.bg === "blur") {
    ctx.save();
    ctx.filter = "blur(22px) brightness(.92)";
    ncwDrawCover(ctx, src, W, H, 1.18);
    ctx.restore();
  } else if (v.bg === "white") { ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, W, H); }
  else if (v.bg === "navy") { ctx.fillStyle = "#101E38"; ctx.fillRect(0, 0, W, H); }
  else if (v.bg === "warm") { ctx.fillStyle = "#B8B2A7"; ctx.fillRect(0, 0, W, H); }
  else {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#3B42DD"); g.addColorStop(.55, "#7318E0"); g.addColorStop(1, "#C026D3");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // subject cutout (corner-colour, same proven approach as Background Remover)
  const subj = document.createElement("canvas"); subj.width = src.width; subj.height = src.height;
  const sctx = subj.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(src, 0, 0);
  const data = sctx.getImageData(0, 0, src.width, src.height); const d = data.data;
  const px = (x2, y2) => { const i = (clamp(y2, 0, src.height - 1) * src.width + clamp(x2, 0, src.width - 1)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const corners = [px(2, 2), px(src.width - 3, 2), px(2, src.height - 3), px(src.width - 3, src.height - 3)];
  const bgc = [0, 1, 2].map((k) => Math.round(corners.reduce((a, c) => a + c[k], 0) / 4));
  const tol = 34, feather = 10;
  for (let i = 0; i < d.length; i += 4) {
    const dist = Math.sqrt((d[i] - bgc[0]) ** 2 + (d[i + 1] - bgc[1]) ** 2 + (d[i + 2] - bgc[2]) ** 2);
    d[i + 3] = Math.round(d[i + 3] * clamp((dist - tol) / feather, 0, 1));
  }
  sctx.putImageData(data, 0, 0);
  // bbox of subject for headroom framing
  let minX = src.width, minY = src.height, maxX = 0, maxY = 0;
  const alpha = sctx.getImageData(0, 0, src.width, src.height).data;
  for (let yy = 0; yy < src.height; yy += 3) {
    for (let xx = 0; xx < src.width; xx += 3) {
      if (alpha[(yy * src.width + xx) * 4 + 3] > 24) {
        if (xx < minX) minX = xx;
        if (xx > maxX) maxX = xx;
        if (yy < minY) minY = yy;
        if (yy > maxY) maxY = yy;
      }
    }
  }
  if (maxX <= minX) { minX = 0; minY = 0; maxX = src.width; maxY = src.height; }
  const bw = maxX - minX, bh = maxY - minY;
  const targetH = H * 1.02;
  const scale = targetH / Math.max(1, bh);
  const dw = bw * scale, dh = bh * scale;
  const dx = (W - dw) / 2 - minX * scale;
  const dy = H * 0.98 - dh - minY * scale;
  ctx.save();
  ctx.filter = `brightness(${1 + num(v.bright, 6) / 100}) contrast(${1 + num(v.contrast, 10) / 100}) saturate(${1 + num(v.saturate, 8) / 100})`;
  ctx.drawImage(subj, dx, dy, src.width * scale, src.height * scale);
  ctx.restore();
  return {
    text: `Headshot ready at ${W}×${H} on a ${v.bg} backdrop. Corner-colour cutout works best on plain backgrounds — busy scenes may need the AI Background Remover tool first.`,
    html: `<canvas class="ncw-canvas" width="${W}" height="${H}" data-source-canvas style="max-width:420px"></canvas>`,
    canvas: out,
    actions: [{ label: "Download headshot PNG", run: () => canvasDownload(out, "ncw-headshot.png") }]
  };
}, { keywords: "headshot professional portrait linkedin dp background replace blur studio backdrop enhance magicshot photoshoot profile picture free" });

/* ---------- Engine: rendering, search, modal, favorites ---------- */
const toolState = { cat: "all", q: "", initialized: false };
let activeTool = null;
let activeToolId = "";
let toolReturnFocus = null;
let activeCtx = null;
let lastOutputText = "";
let lastResult = null;
const FAV_KEY = "ncw-tool-favorites";
const RECENT_KEY = "ncw-tool-recent";
function readJson(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : fallback; } catch { return fallback; } }
function writeJson(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
const favorites = () => new Set(readJson(FAV_KEY, []));
const recents = () => readJson(RECENT_KEY, []);
function toggleFavorite(id) { const s = favorites(); s.has(id) ? s.delete(id) : s.add(id); writeJson(FAV_KEY, [...s]); renderTools(); if (activeTool?.id === id) renderFooterActions(); toast(s.has(id) ? "Added to favorites" : "Removed from favorites"); }
function rememberTool(id) {
  const r = [id, ...recents().filter((x) => x !== id)].slice(0, 12);
  writeJson(RECENT_KEY, r);
  try {
    const usage = JSON.parse(localStorage.getItem("cw-tool-uses") || "{}") || {};
    usage[id] = (Number(usage[id]) || 0) + 1;
    localStorage.setItem("cw-tool-uses", JSON.stringify(usage));
  } catch (e) { /* usage stats are optional */ }
}
function categoryCounts() { const counts = { all: TOOLS.length, favorites: favorites().size, recent: recents().length }; TOOLS.forEach((t) => { counts[t.cat] = (counts[t.cat] || 0) + 1; }); return counts; }
function toolMatches(tool) {
  if (toolState.cat === "favorites" && !favorites().has(tool.id)) return false;
  if (toolState.cat === "recent" && !recents().includes(tool.id)) return false;
  if (toolState.cat !== "all" && toolState.cat !== "favorites" && toolState.cat !== "recent" && tool.cat !== toolState.cat) return false;
  if (!toolState.q) return true;
  if (window.CWFuzzy) {
    const fuzzy = window.CWFuzzy.tools(tool, toolState.q);
    if (fuzzy !== null) return fuzzy;
  }
  const hay = `${tool.name} ${tool.desc} ${NCW_CATEGORIES[tool.cat] || tool.cat} ${tool.keywords || ""}`.toLowerCase();
  return toolState.q.split(/\s+/).every((w) => hay.includes(w));
}
function renderToolFilters() {
  const wrap = $("#tool-filters"); if (!wrap) return;
  const counts = categoryCounts();
  const defs = [["all", "All"], ["favorites", "★ Favorites"], ["recent", "Recent"], ...Object.entries(NCW_CATEGORIES)];
  wrap.innerHTML = defs.map(([id, label]) => `<button type="button" class="chip ${toolState.cat === id ? "chip--active" : ""}" data-tool-cat="${esc(id)}" aria-pressed="${toolState.cat === id}">${NCW_CAT_ICONS[id] ? `<span class="chip-ico">${NCW_CAT_ICONS[id]}</span>` : ""}${esc(label)} <span class="ncw-count">${counts[id] || 0}</span></button>`).join("");
  $$("[data-tool-cat]", wrap).forEach((btn) => btn.addEventListener("click", () => { toolState.cat = btn.dataset.toolCat; renderToolFilters(); renderTools(); }));
  hydrateIcons();
}
function toolIconHash(str) { let h = 2166136261; const s = String(str || ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
let toolIconSeq = 0;
function toolIconSvg(tool, cls = "") {
  if (!tool) return "";
  const seed = toolIconHash(tool.id);
  const idx = TOOLS.indexOf(tool);
  const hue = idx >= 0 ? (idx * 137.508) % 360 : seed % 360;
  const c1 = `hsl(${hue.toFixed(2)} 92% 60%)`;
  const c2 = `hsl(${((hue + 64) % 360).toFixed(2)} 92% 58%)`;
  const uid = `tg${++toolIconSeq}`;
  const delay = `-${((seed % 40) / 10).toFixed(1)}s`;
  const motifs = {
    ai: `<path class="tg-spark" d="M24 7 L27.4 20.6 L41 24 L27.4 27.4 L24 41 L20.6 27.4 L7 24 L20.6 20.6 Z"/><circle class="tg-orbit" cx="38" cy="11" r="2.7"/><circle class="tg-pulse" cx="11" cy="37" r="2.3"/>`,
    brand: `<path class="tg-float" d="M14 30 C8 20 16 9 26 10.5 C36 12 41 23 33.5 30 C29.5 33.7 22.5 33.5 20 37.5 C17.6 41.3 12.4 37.4 14 30 Z"/><circle class="tg-pulse" cx="27" cy="19" r="3"/><circle class="tg-pulse" cx="19" cy="24" r="2.2"/><circle class="tg-orbit" cx="24" cy="24" r="13"/>`,
    creator: `<rect class="tg-pulse" x="8" y="13" width="32" height="23" rx="4.5"/><path class="tg-float" d="M20.5 18.5 L31 24.5 L20.5 30.5 Z"/><path class="tg-dash" d="M8 20 H40 M8 29 H40"/>`,
    seo: `<path class="tg-grow" d="M11 37 V29 M19 37 V23 M27 37 V27 M35 37 V16"/><circle class="tg-orbit" cx="35" cy="16" r="5.2"/><path class="tg-dash" d="M39 20 L43 24"/>`,
    business: `<circle class="tg-pulse" cx="23" cy="25" r="12"/><path class="tg-dash" d="M12 32 L20 25 L27 29 L37 17"/><path class="tg-float" d="M33 17 H37 V21"/>`,
    image: `<rect class="tg-pulse" x="8" y="11" width="32" height="26" rx="4.5"/><path class="tg-dash" d="M11 33 L20 22 L27 30 L32 24 L37 33"/><circle class="tg-orbit" cx="32" cy="18" r="3"/>`,
    pdf: `<path class="tg-pulse" d="M14 7 H29 L36 14 V41 H14 Z"/><path d="M29 7 V14 H36"/><path class="tg-dash" d="M19 22 H31 M19 28 H31 M19 34 H26"/>`,
    text: `<path class="tg-float" d="M12 36 L13.5 28 L31 9.5 L38 16.5 L20 35 Z"/><path class="tg-dash" d="M20 35 L31 24"/><path class="tg-pulse" d="M10 41 H30"/>`,
    construction: `<path class="tg-pulse" d="M9 33 L31 9 L39 17 L17 41 Z"/><path class="tg-dash" d="M15 31 L19 35 M20 26 L24 30 M25 21 L29 25"/><rect class="tg-float" x="8" y="8" width="12" height="7" rx="1.2"/>`
  };
  const inner = motifs[tool.cat] || motifs.brand;
  return `<svg class="tool-icon ${cls}" viewBox="0 0 48 48" width="32" height="32" aria-hidden="true" focusable="false" style="--tg-delay:${delay}">
    <defs><linearGradient id="${uid}" x1="5" y1="5" x2="43" y2="43" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <g fill="none" stroke="url(#${uid})" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</g>
  </svg>`;
}
function renderTools() {
  const grid = $("#tools-grid"), count = $("#tools-count"); if (!grid) return;
  const list = TOOLS.filter(toolMatches); const favs = favorites();
  count.textContent = `${list.length} of ${TOOLS.length} tools${toolState.q ? ` for “${toolState.q}”` : ""}`;
  grid.innerHTML = list.length ? list.map((tool) => {
    const index = TOOLS.indexOf(tool);
    const isPopular = NCW_POPULAR.has(tool.id);
    const isAI = tool.cat === "ai";
    const flags = [
      isPopular ? `<span class="tool-flag tool-flag--hot">🔥 Most Popular</span>` : "",
      isAI ? `<span class="tool-flag tool-flag--ai">✦ AI Powered</span>` : "",
      tool.app ? `<span class="tool-flag tool-flag--app">⚡ Live app</span>` : "",
      !isPopular && !isAI && tool.cat === "brand" ? `<span class="tool-flag tool-flag--new">New</span>` : ""
    ].filter(Boolean).join("");
    return `<article class="tool-card tool-card--${esc(tool.cat)}" data-tool-id="${esc(tool.id)}">
      <button type="button" class="ncw-fav ${favs.has(tool.id) ? "is-fav" : ""}" data-fav="${esc(tool.id)}" aria-pressed="${favs.has(tool.id)}" aria-label="Toggle favorite: ${esc(tool.name)}">${favs.has(tool.id) ? "★" : "☆"}</button>
      <a class="tool-card__link" href="/tools/?tool=${encodeURIComponent(tool.id)}">
      <div class="ncw-tool-top">
        <span class="tool-cat-badge tool-cat-badge--${esc(tool.cat)}"><span class="tool-cat-badge__ico">${NCW_CAT_ICONS[tool.cat] || "✦"}</span><span>${esc(NCW_CATEGORIES[tool.cat] || tool.cat)}</span></span>
      </div>
      <span class="tool-index">${pad2(index + 1)}</span>
      <div class="tool-headline"><span class="tool-glyph" aria-hidden="true">${toolIconSvg(tool)}</span><h3>${esc(tool.name)}</h3></div><p>${esc(tool.desc)}</p>
      <div class="tool-flags">${flags}</div>
      <span class="ncw-launch">Open workspace →</span>
      </a>
    </article>`;
  }).join("") : `<div class="ncw-empty">No tools match your search. Try “contrast”, “GST”, “SRT” or “QR”.</div>`;
  hydrateIcons();
}
function fieldHtml(f) {
  const id = `ncw-${f.key}`; const common = `data-field="${esc(f.key)}" data-type="${esc(f.type)}"`;
  let control = "";
  if (f.type === "textarea") control = `<textarea id="${id}" ${common} rows="${f.rows || 4}" placeholder="${esc(f.placeholder || "")}">${esc(f.def ?? "")}</textarea>`;
  else if (f.type === "select") control = `<select id="${id}" ${common}>${(f.options || []).map(([val, label]) => `<option value="${esc(val)}" ${String(val) === String(f.def) ? "selected" : ""}>${esc(label ?? val)}</option>`).join("")}</select>`;
  else if (f.type === "range") control = `<div class="ncw-range-row"><input id="${id}" type="range" ${common} value="${esc(f.def ?? 50)}" min="${f.min ?? 0}" max="${f.max ?? 100}" step="${f.step ?? 1}"><output data-range-for="${esc(f.key)}">${esc(f.def ?? 50)}</output></div>`;
  else if (f.type === "color") control = `<span class="ncw-color-row"><input id="${id}" type="color" ${common} value="${esc(f.def || "#1e78ff")}"><input type="text" data-color-text-for="${esc(f.key)}" value="${esc(f.def || "#1e78ff")}" aria-label="${esc(f.label)} hex value"></span>`;
  else if (f.type === "checkbox") control = `<label class="ncw-check"><input id="${id}" type="checkbox" ${common} ${f.def ? "checked" : ""}> <span>${esc(f.label)}</span></label>`;
  else if (f.type === "file") control = `<input id="${id}" type="file" ${common} accept="${esc(f.accept || "")}" ${f.multiple ? "multiple" : ""}>`;
  else if (f.type === "date") control = `<input id="${id}" type="date" ${common} value="${esc(f.def || "")}">`;
  else if (f.type === "number") control = `<input id="${id}" type="number" ${common} value="${esc(f.def ?? "")}" min="${f.min ?? ""}" max="${f.max ?? ""}" step="${f.step ?? "any"}" placeholder="${esc(f.placeholder || "")}">`;
  else control = `<input id="${id}" type="text" ${common} value="${esc(f.def ?? "")}" placeholder="${esc(f.placeholder || "")}">`;
  if (f.type === "checkbox") return `<div class="field ncw-field">${control}</div>`;
  return `<div class="field ncw-field"><label for="${id}">${esc(f.label)}</label>${control}</div>`;
}
function gatherValues(scope) {
  const vals = {};
  $$("[data-field]", scope).forEach((input) => {
    const key = input.dataset.field, type = input.dataset.type;
    if (type === "file") vals[key] = input.multiple ? [...input.files] : (input.files?.[0] || null);
    else if (type === "checkbox") vals[key] = input.checked;
    else if (type === "number" || type === "range") vals[key] = num(input.value, 0);
    else vals[key] = input.value;
  });
  $$("[data-color-text-for]", scope).forEach((input) => { const key = input.dataset.colorTextFor; const colorInput = $(`[data-field="${CSS.escape(key)}"]`, scope); if (colorInput && /^#[0-9a-f]{6}$/i.test(input.value.trim())) { colorInput.value = input.value.trim(); vals[key] = input.value.trim(); } });
  return vals;
}
function normalizeResult(result) {
  if (result == null) return { text: "", html: "" };
  if (typeof result === "string") return { text: result, html: "" };
  return { text: result.text ?? "", html: result.html ?? "", canvas: result.canvas, actions: result.actions || [] };
}
let runSeq = 0;
async function runActiveTool() {
  if (!activeTool || !activeCtx) return;
  const seq = ++runSeq;
  const out = activeCtx.outputEl; out.innerHTML = `<div class="ncw-running" role="status">Running…</div>`;
  try {
    const vals = gatherValues(activeCtx.root);
    const result = normalizeResult(await activeTool.run(vals, activeCtx));
    if (seq !== runSeq || !activeTool || !activeCtx) return;
    lastResult = result;
    const parts = [];
    if (result.html) parts.push(result.html);
    if (result.text) parts.push(`<pre class="ncw-output-text">${esc(result.text)}</pre>`);
    if (!parts.length) parts.push(`<pre class="ncw-output-text"></pre>`);
    out.innerHTML = parts.join("");
    if (result.canvas) {
      let target = $("canvas[data-source-canvas]", out) || $("canvas.ncw-canvas", out) || $("canvas", out);
      if (!target) { target = document.createElement("canvas"); target.className = "ncw-canvas"; out.prepend(target); }
      target.width = result.canvas.width; target.height = result.canvas.height;
      target.getContext("2d").drawImage(result.canvas, 0, 0);
    }
    lastOutputText = result.text || (out.textContent || "").trim();
    renderFooterActions(result.actions || []);
  } catch (err) {
    lastOutputText = "";
    const message = err?.message || "This tool could not complete that action.";
    // Missing-input prompts are guidance, not failures — show a calm hint.
    const isPrompt = /^(choose|add|upload|select|drop|pick|paste|enter at least)\b/i.test(message);
    out.innerHTML = isPrompt
      ? `<div class="ncw-hint" role="status">${esc(message)}</div>`
      : `<div class="ncw-error" role="alert">${esc(message)}</div>`;
    renderFooterActions([]);
  }
}
function renderFooterActions(custom = []) {
  const wrap = $("#tool-actions"); if (!wrap || !activeTool) return;
  const isFav = favorites().has(activeTool.id);
  const btn = (label, action, primary = false) => `<button type="button" class="btn ${primary ? "btn--primary" : "btn--tonal"} btn--small" data-tool-action="${esc(action)}">${esc(label)}</button>`;
  const wa = `https://wa.me/919241111191?text=${encodeURIComponent(`Hi Natwar, I'm using the ${activeTool.name} tool and need a custom design.`)}`;
  const shareWa = `https://wa.me/?text=${encodeURIComponent(`Free tool: ${activeTool.name} → ${location.origin}${location.pathname}?tool=${activeTool.id}`)}`;
  const lead = activeTool.app
    ? `<a class="btn btn--primary btn--small" href="/apps/marketpulse-pro/index.html" target="_blank" rel="noopener">Open full screen</a>`
    : [btn("Run", "run", true), btn("Copy output", "copy"), btn("Download .txt", "download")].join("");
  wrap.innerHTML = [
    lead,
    btn("Share link", "share"),
    `<button type="button" class="btn btn--outline btn--small" data-tool-action="favorite" aria-pressed="${isFav}">${isFav ? "★ Favorited" : "☆ Favorite"}</button>`,
    `<a class="btn btn--outline btn--small" href="${shareWa}" target="_blank" rel="noopener">Share on WhatsApp</a>`,
    `<a class="btn btn--outline btn--small" href="${wa}" target="_blank" rel="noopener">Need custom design? Hire Natwar</a>`,
    ...custom.map((a, i) => `<button type="button" class="btn btn--outline btn--small" data-custom-action="${i}">${esc(a.label)}</button>`)
  ].join("");
  $("[data-tool-action='run']", wrap)?.addEventListener("click", runActiveTool);
  $("[data-tool-action='copy']", wrap)?.addEventListener("click", () => copyText(lastOutputText || (activeCtx.outputEl.textContent || "").trim(), "Output copied"));
  $("[data-tool-action='download']", wrap)?.addEventListener("click", () => downloadText(`${activeTool.id}-output.txt`, lastOutputText || (activeCtx.outputEl.textContent || "").trim()));
  $("[data-tool-action='share']", wrap)?.addEventListener("click", () => copyText(`${location.origin}${location.pathname}?tool=${activeTool.id}`, "Direct tool link copied"));
  $("[data-tool-action='favorite']", wrap)?.addEventListener("click", () => toggleFavorite(activeTool.id));
  $$("[data-custom-action]", wrap).forEach((b) => b.addEventListener("click", async () => { try { await custom[Number(b.dataset.customAction)]?.run(gatherValues(activeCtx.root), activeCtx); } catch (e) { toast(e?.message || "Action failed"); } }));
}
/* ---------- Deep-link SEO for ?tool=<id> ----------
   Each tool URL in sitemap.xml is a canonical landing page, not a query
   duplicate of /tools/: the canonical, Open Graph block, title/description
   and WebApplication/BreadcrumbList schema all describe the open tool, and
   revert when the modal is closed. */
const TOOL_SEO_BASE = {
  url: "https://natwarrathore.in/tools/",
  title: document.title,
  desc: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
  ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "",
  ogDesc: document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "",
  twTitle: document.querySelector('meta[name="twitter:title"]')?.getAttribute("content") || "",
  twDesc: document.querySelector('meta[name="twitter:description"]')?.getAttribute("content") || ""
};
function setHeadAttr(selector, attr, value) {
  const el = document.querySelector(selector);
  if (el && value != null) el.setAttribute(attr, value);
}
function setToolSeo(tool) {
  if (!tool) return;
  const url = `${TOOL_SEO_BASE.url}?tool=${encodeURIComponent(tool.id)}`;
  const title = `${tool.name} — Free Tool | Natwar Rathore Creative World`;
  setHeadAttr('link[rel="canonical"]', "href", url);
  setHeadAttr('meta[property="og:url"]', "content", url);
  setHeadAttr('meta[property="og:type"]', "content", "website");
  setHeadAttr('meta[property="og:title"]', "content", title);
  setHeadAttr('meta[property="og:description"]', "content", tool.desc);
  setHeadAttr('meta[name="twitter:title"]', "content", title);
  setHeadAttr('meta[name="twitter:description"]', "content", tool.desc);
  setHeadAttr('meta[name="description"]', "content", tool.desc);
  document.title = title;
  /* The hub's CollectionPage/BreadcrumbList describes /tools/. While a tool
     deep link is open its own schema is authoritative, so park the hub block
     under a non-executable type until the tool closes. */
  [...document.querySelectorAll('script[type="application/ld+json"]')].forEach((el) => {
    if (el.id === "ncw-tool-schema" || el.dataset.ncwParked) return;
    el.dataset.ncwParked = "1";
    el.type = "application/ld+json-baseline";
  });
  let schema = document.getElementById("ncw-tool-schema");
  if (!schema) {
    schema = document.createElement("script");
    schema.type = "application/ld+json";
    schema.id = "ncw-tool-schema";
    document.head.appendChild(schema);
  }
  schema.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${url}#app`,
        name: tool.name,
        url,
        description: tool.desc,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any (web browser)",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
        inLanguage: "en-IN",
        isPartOf: { "@id": "https://natwarrathore.in/tools/#webpage" },
        publisher: { "@id": "https://natwarrathore.in/#business" }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://natwarrathore.in/" },
          { "@type": "ListItem", position: 2, name: "Creator Lab", item: TOOL_SEO_BASE.url },
          { "@type": "ListItem", position: 3, name: tool.name, item: url }
        ]
      }
    ]
  });
}
function resetToolSeo() {
  setHeadAttr('link[rel="canonical"]', "href", TOOL_SEO_BASE.url);
  setHeadAttr('meta[property="og:url"]', "content", TOOL_SEO_BASE.url);
  setHeadAttr('meta[property="og:type"]', "content", "website");
  setHeadAttr('meta[property="og:title"]', "content", TOOL_SEO_BASE.ogTitle);
  setHeadAttr('meta[property="og:description"]', "content", TOOL_SEO_BASE.ogDesc);
  setHeadAttr('meta[name="twitter:title"]', "content", TOOL_SEO_BASE.twTitle);
  setHeadAttr('meta[name="twitter:description"]', "content", TOOL_SEO_BASE.twDesc);
  setHeadAttr('meta[name="description"]', "content", TOOL_SEO_BASE.desc);
  document.title = TOOL_SEO_BASE.title;
  document.getElementById("ncw-tool-schema")?.remove();
  [...document.querySelectorAll('script[type="application/ld+json-baseline"]')].forEach((el) => {
    el.type = "application/ld+json";
    delete el.dataset.ncwParked;
  });
}
function openTool(toolOrQuery, trigger) {
  const tool = typeof toolOrQuery === "object" ? toolOrQuery : findTool(toolOrQuery);
  if (!tool) { toast("Tool not found."); return false; }
  closeTool(true);
  activeTool = tool; activeToolId = tool.id; rememberTool(tool.id);
  const opener = trigger && trigger.focus ? trigger : document.activeElement;
  toolReturnFocus = opener && opener !== document.body && opener !== document.documentElement ? opener : null;
  const modal = $("#tool-modal"), body = $("#tool-modal-body"), title = $("#tool-modal-title");
  if (!modal || !body) return false;
  title.textContent = `${pad2(TOOLS.indexOf(tool) + 1)}. ${tool.name}`;
  const tag = [
    tool.cat === "ai" ? `<span class="tool-flag tool-flag--ai">✦ AI Powered</span>` : "",
    NCW_POPULAR.has(tool.id) ? `<span class="tool-flag tool-flag--hot">🔥 Most Popular</span>` : "",
    tool.app ? `<span class="tool-flag tool-flag--app">⚡ Live app</span>` : ""
  ].filter(Boolean).join("");
  const workspace = tool.app
    ? `<section class="ncw-output-wrap ncw-output-wrap--app" aria-live="polite"><h4 class="ncw-split-title">Live workspace</h4><div class="ncw-output ncw-output--app" data-output></div></section>`
    : `<div class="ncw-tool-split">
      <form class="ncw-tool-form" id="ncw-tool-form" novalidate><div class="ncw-form-head"><h4 class="ncw-split-title">Inputs</h4><button type="button" class="btn btn--tonal btn--small" data-load-sample>Load sample data</button></div>${tool.fields.map(fieldHtml).join("")}</form>
      <section class="ncw-output-wrap" aria-live="polite"><h4 class="ncw-split-title">Live output</h4><div class="ncw-output" data-output></div></section>
    </div>`;
  body.innerHTML = `<div class="ncw-tool-identity"><span class="tool-workspace-glyph" aria-hidden="true">${toolIconSvg(tool)}</span><span class="tool-cat-badge tool-cat-badge--${esc(tool.cat)}"><span class="tool-cat-badge__ico">${NCW_CAT_ICONS[tool.cat] || "✦"}</span><span>${esc(NCW_CATEGORIES[tool.cat] || tool.cat)}</span></span>${tag}<p class="ncw-tool-desc">${esc(tool.desc)}</p></div>${workspace}`;
  hydrateIcons();
  modal.hidden = false; modal.setAttribute("aria-hidden", "false");
  try {
    const url = new URL(location.href);
    url.searchParams.set("tool", tool.id);
    url.searchParams.delete("article");
    history.replaceState(null, "", url.pathname + url.search);
  } catch (e) { /* URL updates are a progressive enhancement */ }
  window.CWMeta?.set(`${tool.name} — Free Tool | Natwar Rathore Creative World`, `${tool.name}: ${tool.desc}`);
  setToolSeo(tool);
  document.body.style.overflow = "hidden";
  const outputEl = $("[data-output]", body);
  activeCtx = { root: body, outputEl, values: () => gatherValues(body), cleanup: [], run: runActiveTool };
  const form = $("#ncw-tool-form", body);
  $("[data-load-sample]", body)?.addEventListener("click", () => {
    tool.fields.forEach((f) => {
      const el = body.querySelector(`[data-field="${f.key}"]`);
      if (!el) return;
      if (f.type === "checkbox") el.checked = Boolean(f.def);
      else if (f.type === "file") el.value = "";
      else el.value = f.def ?? "";
    });
    runActiveTool();
    toast("Sample data loaded");
  });
  if (form) {
    form.addEventListener("input", (e) => {
      const rangeOut = e.target.closest?.("[data-field]") ? $(`[data-range-for="${CSS.escape(e.target.dataset.field)}"]`, body) : null;
      if (rangeOut) rangeOut.value = e.target.value;
      if (e.target.matches("[data-color-text-for]")) { const key = e.target.dataset.colorTextFor; const ci = $(`[data-field="${CSS.escape(key)}"]`, body); if (ci && /^#[0-9a-f]{6}$/i.test(e.target.value.trim())) ci.value = e.target.value.trim(); }
      if (tool.live && e.target.matches("[data-field]")) runActiveTool();
    });
    form.addEventListener("change", (e) => { if (e.target.matches("[type='color']")) { const txt = $(`[data-color-text-for="${CSS.escape(e.target.dataset.field)}"]`, body); if (txt) txt.value = e.target.value; } if (tool.live) runActiveTool(); });
    form.addEventListener("submit", (e) => { e.preventDefault(); runActiveTool(); });
  }
  if (typeof tool.mount === "function") { try { tool.mount(body, activeCtx); } catch (e) { console.error(e); } }
  runActiveTool();
  setTimeout(() => window.CWExperience?.refreshIcons?.(), 0);
  setTimeout(() => { const first = $("input, textarea, select, button", body) || $("#tool-modal-close"); first?.focus({ preventScroll: true }); }, 30);
  renderToolFilters();
  return true;
}
function closeTool(silent = false) {
  if (activeCtx?.cleanup) activeCtx.cleanup.forEach((fn) => { try { fn(); } catch {} });
  const modal = $("#tool-modal"); if (modal) { modal.hidden = true; modal.setAttribute("aria-hidden", "true"); }
  document.body.style.overflow = ""; const closedId = activeToolId; activeTool = null; activeToolId = ""; activeCtx = null; lastResult = null;
  window.CWMeta?.reset();
  resetToolSeo();
  try {
    const url = new URL(location.href);
    if (url.searchParams.has("tool")) {
      url.searchParams.delete("tool");
      history.replaceState(null, "", url.pathname + url.search);
    }
  } catch (e) { /* ignore */ }
  if (!silent) {
    if (toolReturnFocus && document.contains(toolReturnFocus)) { try { toolReturnFocus.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
    else {
      const id = closedId || location.hash.replace(/^#tool-/, "");
      const card = id ? $(`[data-tool-id="${CSS.escape(id)}"] .tool-card__link`) : null;
      if (card) { try { card.focus({ preventScroll: true }); card.scrollIntoView?.({ block: "nearest" }); } catch (e) { /* noop */ } }
    }
  }
  toolReturnFocus = null;
}
function findTool(query) {
  if (!query) return null; const q = String(query).toLowerCase().trim(); const slug = slugify(q);
  return TOOLS.find((t) => t.id === slug) || TOOLS.find((t) => t.name.toLowerCase() === q) || TOOLS.find((t) => t.name.toLowerCase().includes(q) || t.keywords.toLowerCase().includes(q) || (NCW_CATEGORIES[t.cat] || "").toLowerCase().includes(q)) || null;
}
function filterTools(cat) {
  const valid = ["all", "favorites", "recent", ...Object.keys(NCW_CATEGORIES)];
  if (!valid.includes(cat)) return;
  toolState.cat = cat; renderToolFilters(); renderTools();
  document.getElementById("tools")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
function initTools() {
  if (toolState.initialized) return; toolState.initialized = true;
  const search = $("#tools-search");
  if (search) { let t; search.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { toolState.q = search.value.trim().toLowerCase(); renderTools(); }, 120); }); }
  const grid = $("#tools-grid");
  if (grid) {
    grid.addEventListener("click", (e) => {
      const fav = e.target.closest("[data-fav]");
      if (fav) { e.stopPropagation(); toggleFavorite(fav.dataset.fav); return; }
      const card = e.target.closest("[data-tool-id]");
      if (!card) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      openTool(card.dataset.toolId, card.querySelector(".tool-card__link") || card);
    });
  }
  $("#tool-modal-close")?.addEventListener("click", () => closeTool());
  $(".tool-modal__backdrop")?.addEventListener("click", () => closeTool());
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeTool) { closeTool(); return; }
    if (e.key === "Tab" && activeTool) {
      const modal = $("#tool-modal");
      if (!modal) return;
      const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const f = [...modal.querySelectorAll(sel)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  renderToolFilters(); renderTools();

  /* Deep links: ?tool=<id> (and ?q=<search>) */
  try {
    const searchParams = new URL(location.href).searchParams;
    const deepTool = searchParams.get("tool");
    const deepQuery = searchParams.get("q");
    if (deepQuery && search) { search.value = deepQuery; toolState.q = deepQuery.trim().toLowerCase(); renderTools(); setTimeout(() => document.getElementById("tools")?.scrollIntoView({ block: "start" }), 120); }
    if (deepTool) setTimeout(() => openTool(deepTool), 180);
  } catch (e) { /* ignore malformed URLs */ }
  const hashTool = location.hash.startsWith("#tool-") ? location.hash.slice(6) : "";
  if (hashTool) setTimeout(() => openTool(hashTool), 250);
}

  /* Drag & Drop Image Analysis — pick (or drop) an image, read its stats on-device. */
T("Drag & Drop Image Analysis", "ai", "Pick or drop an image (JPG/PNG/WebP, up to 10MB) to read its dimensions, format, file size and dominant colours — everything stays on your device.", [
  FIELD.file("image", "Image (JPG/PNG/WebP, up to 10MB)", "image/jpeg,image/png,image/webp")
], async (v) => {
  const file = v.image?.[0] || v.image;
  if (!file) throw new Error("Upload an image above — or drop it into the tool window — then press Run.");
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) throw new Error("Unsupported file type — please use JPG, PNG or WebP.");
  if (file.size > 10 * 1024 * 1024) throw new Error("File is larger than 10MB — please compress it or pick a smaller image.");
  const { img, url } = await loadImageFile(file);
  /* Quantised colour sampling on a small offscreen canvas (fast, low memory). */
  const sample = document.createElement("canvas");
  const sw = Math.min(160, img.naturalWidth || 160), sh = Math.max(1, Math.round(sw * (img.naturalHeight / Math.max(1, img.naturalWidth))));
  sample.width = sw; sample.height = sh;
  const sctx = sample.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, sw, sh);
  const data = sctx.getImageData(0, 0, sw, sh).data;
  const counts = {};
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const key = `${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`;
    counts[key] = (counts[key] || 0) + 1;
  }
  const topColors = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key]) => {
    const [r, g, b] = key.split(",").map((n) => (Number(n) << 4) + 8);
    return rgbToHex({ r, g, b });
  });
  const format = (file.type.split("/")[1] || "image").toUpperCase();
  const sizeKb = (file.size / 1024).toFixed(1);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  const html = `<div class="ncw-analysis"><img class="ncw-analysis-preview" src="${url}" alt="Uploaded preview" width="${img.naturalWidth}" height="${img.naturalHeight}">
    <div class="ncw-analysis-facts">
      <p><strong>File:</strong> ${esc(file.name)}</p>
      <p><strong>Dimensions:</strong> ${int(img.naturalWidth)} × ${int(img.naturalHeight)} px</p>
      <p><strong>Format:</strong> ${esc(format)} · <strong>Size:</strong> ${sizeKb} KB</p>
      <p><strong>Dominant colours:</strong></p>
      <div class="ncw-swatches">${topColors.map((c) => `<span class="ncw-swatch" style="background:${c}" title="${c}"><b>${c}</b></span>`).join("")}</div>
    </div></div>`;
  return {
    text: `Image analysis — ${file.name}\nDimensions: ${img.naturalWidth} × ${img.naturalHeight} px\nFormat: ${format} · Size: ${sizeKb} KB\nDominant colours: ${topColors.join(", ")}`,
    html,
    actions: [{ label: "Download palette (.txt)", run: () => downloadText("image-palette.txt", `Dominant colours for ${file.name}:\n${topColors.join("\n")}`) }]
  };
}, { keywords: "image analysis dimensions dominant colors palette drop upload jpg png webp inspector metadata" });

/* ---------- Shared Local Ollama Bridge (localhost-only, zero external uploads) ---------- */
const CWOllama = (() => {
  const PREFS_KEY = "cw-ollama-prefs";
  const DEFAULT_URL = "http://localhost:11434";
  const state = { url: DEFAULT_URL, model: "", models: [], connected: false, lastError: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || "null");
    if (saved && typeof saved === "object") {
      if (saved.url) state.url = String(saved.url);
      if (saved.model) state.model = String(saved.model);
    }
  } catch { /* ignore storage errors */ }

  function save() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ url: state.url, model: state.model })); } catch { /* ignore */ }
  }
  function normalizeLocalUrl(raw) {
    const input = String(raw || DEFAULT_URL).trim().replace(/\/+$/, "");
    let u;
    try { u = new URL(input); } catch { throw new Error("Enter a valid local URL such as http://localhost:11434."); }
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Only http:// or https:// loopback URLs are allowed.");
    const host = u.hostname.toLowerCase();
    if (host !== "localhost" && host !== "127.0.0.1" && host !== "::1" && host !== "[::1]") {
      throw new Error("Privacy lock: Ollama connector only permits local loopback hosts (localhost or 127.0.0.1).");
    }
    return u.origin;
  }
  async function listModels(rawUrl) {
    const base = normalizeLocalUrl(rawUrl || state.url);
    state.url = base;
    try {
      const sig = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(3500) : undefined;
      const res = await fetch(`${base}/api/tags`, { signal: sig });
      if (!res || !res.ok) throw new Error(`HTTP ${res?.status || 0}`);
      const data = await res.json();
      const models = Array.isArray(data?.models) ? data.models.map((m) => String(m.name || m.model || "")).filter(Boolean) : [];
      state.connected = true;
      state.models = models;
      if (!state.model || (models.length && !models.includes(state.model))) state.model = models[0] || state.model;
      state.lastError = "";
      save();
      return { ok: true, url: base, models, model: state.model };
    } catch (e) {
      state.connected = false;
      state.models = [];
      state.lastError = e?.message || "Connection refused";
      save();
      return { ok: false, url: base, models: [], error: state.lastError };
    }
  }
  async function generate({ prompt, system = "", model, url } = {}) {
    const base = normalizeLocalUrl(url || state.url);
    const chosen = String(model || state.model || "").trim();
    if (!chosen) throw new Error("Select or enter an installed local Ollama model first.");
    const sig = typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined;
    const res = await fetch(`${base}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: chosen, prompt: String(prompt || ""), system: String(system || ""), stream: false }),
      signal: sig
    });
    if (!res || !res.ok) throw new Error(`Ollama returned HTTP ${res?.status || 0}`);
    const data = await res.json();
    state.connected = true;
    state.model = chosen;
    state.lastError = "";
    save();
    return { ok: true, model: chosen, text: String(data?.response || "").trim(), evalCount: data?.eval_count || 0, durationMs: Math.round((data?.total_duration || 0) / 1e6) };
  }
  function setActiveModel(model) {
    state.model = String(model || "").trim();
    save();
  }
  return {
    getConfig: () => ({ ...state }),
    setActiveModel,
    normalizeLocalUrl,
    listModels,
    generate
  };
})();
window.CWOllama = CWOllama;

/* ---------- Tool 120: Editorial Diagram Generator (inspired by diagram-design) ---------- */
const DIAGRAM_PRESETS = {
  flowchart: {
    title: "Client Production Pipeline",
    subtitle: "FLOWCHART · 4PX SPATIAL GRID · ZERO SHADOWS",
    nodes: "01 Brief Intake | Fixed scope in 15 min\n* 02 Storyboard & Hook | 2-second visual lock\n03 Edit & Color Grade | 24–48h first cut\n* 04 Client Review | Consolidated feedback\n05 Final Export | 9:16 + 16:9 masters"
  },
  architecture: {
    title: "Zero-Upload Browser Stack",
    subtitle: "ARCHITECTURE · CLIENT-SIDE + EDGE SSR",
    nodes: "Browser UI | Canvas, SVG, LocalStorage\n* Edge Middleware | Cloudflare HTMLRewriter\nStatic CDN | Immutable Assets + Shards\n* Local Ollama | Optional localhost:11434"
  },
  sequence: {
    title: "Brief-to-Delivery Sequence",
    subtitle: "SEQUENCE · ASYNC CLIENT HANDOFF",
    nodes: "Client -> Studio | Send scope via WhatsApp\n* Studio -> Client | Fixed quote + timeline\nEditor -> Studio | Cut + audio ducking (-16 dB)\n* Studio -> Client | Master files + usage sheet"
  },
  funnel: {
    title: "Creator Lab Conversion Funnel",
    subtitle: "FUNNEL · ORGANIC SEARCH TO STUDIO BRIEF",
    nodes: "100% Search & Social | Free tools + 270+ Vault\n* 42% Tool Run | Zero sign-up utility value\n14% Scope Estimator | Instant INR / USD ballpark\n* 4.8% Qualified Lead | Pre-filled WhatsApp brief"
  },
  timeline: {
    title: "5-Day Brand Identity Sprint",
    subtitle: "TIMELINE · STRATEGY TO VECTOR MASTERS",
    nodes: "Day 1 | Audit & competitor map\n* Day 2 | Pencil directions + 16px test\nDay 3 | Vector geometry + monochrome\nDay 4 | Palette, type scale & mockups\n* Day 5 | AI/SVG/PNG + usage sheet"
  },
  comparison: {
    title: "Generic Agency vs Direct Studio",
    subtitle: "COMPARISON · SPEED, COST & ACCOUNTABILITY",
    nodes: "Account Managers :: Direct Creative Director\nHourly Billing :: Fixed Written Quote\n* 10–14 Day Turnaround :: 24–48h Reels / 3–5d Brand\n* Raster JPG Exports :: Full AI / SVG / CMYK Masters"
  }
};

function parseDiagramNodes(raw) {
  const lines = String(raw || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 8);
  let focalUsed = 0;
  return lines.map((line, idx) => {
    let focal = false;
    let clean = line;
    if (clean.startsWith("*")) {
      clean = clean.replace(/^\*+\s*/, "");
      if (focalUsed < 2) { focal = true; focalUsed++; }
    }
    if (clean.includes("::")) {
      const [left, right] = clean.split("::").map((s) => s.trim());
      return { id: idx + 1, label: left || `Before ${idx + 1}`, sub: right || "", focal };
    }
    if (clean.includes("->")) {
      const [pair, msg] = clean.split("|").map((s) => s.trim());
      const [from, to] = (pair || "").split("->").map((s) => s.trim());
      return { id: idx + 1, label: from || "Sender", sub: to || "Receiver", msg: msg || pair, focal };
    }
    const [label, sub] = clean.split("|").map((s) => s.trim());
    return { id: idx + 1, label: label || `Step ${idx + 1}`, sub: sub || "", focal };
  });
}

function buildEditorialDiagram(v) {
  const layout = String(v.layout || "flowchart");
  const title = String(v.title || "Editorial Diagram").trim();
  const subtitle = String(v.subtitle || "4PX SPATIAL GRID · ZERO SHADOWS").trim();
  const accent = /^#[0-9a-f]{6}$/i.test(String(v.accent || "").trim()) ? String(v.accent).trim() : "#ff3b1d";
  const themeMap = {
    light: { bg: "#F7F5F0", panel: "#FFFFFF", ink: "#141413", muted: "#5C5B55", rule: "#D8D3C8", grid: "#ECE8DF", accentInk: "#FFFFFF" },
    dark: { bg: "#0E1015", panel: "#151821", ink: "#F5F2EB", muted: "#A3A8B4", rule: "#2B303D", grid: "#1A1E29", accentInk: "#FFFFFF" },
    editorial: { bg: "#F4EFE6", panel: "#FAF7F2", ink: "#1B1917", muted: "#686259", rule: "#DDD4C4", grid: "#EAE2D3", accentInk: "#FFFFFF" }
  };
  const pal = themeMap[v.theme] || themeMap.light;
  const items = parseDiagramNodes(v.nodes);
  if (!items.length) throw new Error("Add at least one node line to render the diagram.");

  const W = 880;
  const snap4 = (n) => Math.round(n / 4) * 4;
  const parts = [];
  const headerH = 96;
  let H = 400;

  parts.push(`<defs><pattern id="ncw-grid-4" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M 16 0 L 0 0 0 16" fill="none" stroke="${pal.grid}" stroke-width="1"/></pattern><marker id="ncw-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${pal.muted}"/></marker><marker id="ncw-arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="${accent}"/></marker></defs>`);

  const headerSvg = () => [
    `<rect x="0" y="0" width="${W}" height="${H}" fill="${pal.bg}"/>`,
    `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#ncw-grid-4)" opacity="0.85"/>`,
    `<rect x="24" y="20" width="${W - 48}" height="${H - 40}" fill="${pal.panel}" stroke="${pal.rule}" stroke-width="1"/>`,
    `<text x="48" y="48" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" letter-spacing="1.6" fill="${accent}">${esc(subtitle.slice(0, 68))}</text>`,
    `<text x="48" y="76" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700" fill="${pal.ink}">${esc(title.slice(0, 64))}</text>`,
    `<line x1="48" y1="${headerH}" x2="${W - 48}" y2="${headerH}" stroke="${pal.rule}" stroke-width="1"/>`
  ].join("");

  const body = [];
  if (layout === "flowchart") {
    const cols = items.length <= 3 ? items.length : 3;
    const boxW = snap4((W - 144 - (cols - 1) * 32) / cols);
    const boxH = 88;
    const rows = Math.ceil(items.length / cols);
    H = snap4(headerH + 40 + rows * boxH + (rows - 1) * 40 + 44);
    items.forEach((it, idx) => {
      const r = Math.floor(idx / cols), c = idx % cols;
      const x = snap4(48 + c * (boxW + 32));
      const y = snap4(headerH + 32 + r * (boxH + 40));
      const stroke = it.focal ? accent : pal.rule;
      const sw = it.focal ? 2 : 1;
      const fill = it.focal ? pal.panel : pal.bg;
      body.push(`<rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
      if (it.focal) body.push(`<rect x="${x}" y="${y}" width="6" height="${boxH}" rx="2" fill="${accent}"/>`);
      body.push(`<text x="${x + 16}" y="${y + 24}" font-family="ui-monospace, monospace" font-size="10" fill="${it.focal ? accent : pal.muted}">${pad2(it.id)}${it.focal ? " · FOCAL" : ""}</text>`);
      body.push(`<text x="${x + 16}" y="${y + 46}" font-family="system-ui, sans-serif" font-size="14" font-weight="700" fill="${pal.ink}">${esc(it.label.slice(0, 28))}</text>`);
      if (it.sub) body.push(`<text x="${x + 16}" y="${y + 68}" font-family="system-ui, sans-serif" font-size="12" fill="${pal.muted}">${esc(it.sub.slice(0, 34))}</text>`);
      if (idx < items.length - 1) {
        const nextR = Math.floor((idx + 1) / cols);
        if (nextR === r) {
          body.push(`<line x1="${x + boxW}" y1="${y + boxH / 2}" x2="${x + boxW + 30}" y2="${y + boxH / 2}" stroke="${it.focal ? accent : pal.muted}" stroke-width="1.5" marker-end="url(#${it.focal ? "ncw-arrow-accent" : "ncw-arrow"})"/>`);
        } else {
          const midY = y + boxH + 20;
          const nextX = snap4(48 + boxW / 2);
          body.push(`<path d="M ${x + boxW / 2} ${y + boxH} L ${x + boxW / 2} ${midY} L ${nextX} ${midY} L ${nextX} ${y + boxH + 38}" fill="none" stroke="${pal.muted}" stroke-width="1.5" marker-end="url(#ncw-arrow)"/>`);
        }
      }
    });
  } else if (layout === "architecture") {
    const rowH = 72;
    H = snap4(headerH + 36 + items.length * (rowH + 24) + 28);
    items.forEach((it, idx) => {
      const x = 64, w = W - 128, y = snap4(headerH + 28 + idx * (rowH + 24));
      body.push(`<rect x="${x}" y="${y}" width="${w}" height="${rowH}" rx="4" fill="${it.focal ? pal.panel : pal.bg}" stroke="${it.focal ? accent : pal.rule}" stroke-width="${it.focal ? 2 : 1}"/>`);
      body.push(`<rect x="${x + 12}" y="${y + 14}" width="84" height="24" rx="4" fill="${it.focal ? accent : pal.grid}"/>`);
      body.push(`<text x="${x + 54}" y="${y + 30}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" font-weight="700" fill="${it.focal ? pal.accentInk : pal.muted}">L${pad2(it.id)}</text>`);
      body.push(`<text x="${x + 116}" y="${y + 32}" font-family="system-ui, sans-serif" font-size="15" font-weight="700" fill="${pal.ink}">${esc(it.label.slice(0, 48))}</text>`);
      if (it.sub) body.push(`<text x="${x + 116}" y="${y + 52}" font-family="system-ui, sans-serif" font-size="12" fill="${pal.muted}">${esc(it.sub.slice(0, 68))}</text>`);
      if (idx < items.length - 1) {
        body.push(`<line x1="${W / 2}" y1="${y + rowH}" x2="${W / 2}" y2="${y + rowH + 22}" stroke="${it.focal ? accent : pal.muted}" stroke-width="1.5" marker-end="url(#${it.focal ? "ncw-arrow-accent" : "ncw-arrow"})"/>`);
      }
    });
  } else if (layout === "sequence") {
    const actors = [...new Set(items.flatMap((it) => [it.label, it.sub || "Studio"]))].slice(0, 4);
    const stepH = 60;
    H = snap4(headerH + 88 + items.length * stepH + 40);
    const colX = (name) => {
      const i = Math.max(0, actors.indexOf(name));
      return snap4(120 + i * ((W - 240) / Math.max(1, actors.length - 1)));
    };
    actors.forEach((act) => {
      const cx = colX(act);
      body.push(`<rect x="${cx - 72}" y="${headerH + 24}" width="144" height="36" rx="4" fill="${pal.bg}" stroke="${pal.rule}" stroke-width="1"/>`);
      body.push(`<text x="${cx}" y="${headerH + 47}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="${pal.ink}">${esc(act.slice(0, 18))}</text>`);
      body.push(`<line x1="${cx}" y1="${headerH + 60}" x2="${cx}" y2="${H - 44}" stroke="${pal.rule}" stroke-width="1" stroke-dasharray="4 4"/>`);
    });
    items.forEach((it, idx) => {
      const y = snap4(headerH + 92 + idx * stepH);
      const x1 = colX(it.label), x2 = colX(it.sub || actors[1] || actors[0]);
      const same = x1 === x2;
      const stroke = it.focal ? accent : pal.muted;
      if (same) {
        body.push(`<path d="M ${x1} ${y} h 56 v 24 h -54" fill="none" stroke="${stroke}" stroke-width="1.5" marker-end="url(#${it.focal ? "ncw-arrow-accent" : "ncw-arrow"})"/>`);
        body.push(`<text x="${x1 + 64}" y="${y + 16}" font-family="system-ui, sans-serif" font-size="12" font-weight="${it.focal ? "700" : "500"}" fill="${it.focal ? accent : pal.ink}">${pad2(it.id)}. ${esc((it.msg || it.label).slice(0, 36))}</text>`);
      } else {
        const dir = x2 > x1 ? -2 : 2;
        body.push(`<line x1="${x1}" y1="${y + 12}" x2="${x2 + dir}" y2="${y + 12}" stroke="${stroke}" stroke-width="1.5" marker-end="url(#${it.focal ? "ncw-arrow-accent" : "ncw-arrow"})"/>`);
        body.push(`<text x="${(x1 + x2) / 2}" y="${y + 4}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="${it.focal ? "700" : "500"}" fill="${it.focal ? accent : pal.ink}">${pad2(it.id)}. ${esc((it.msg || it.label).slice(0, 40))}</text>`);
      }
    });
  } else if (layout === "funnel") {
    const stageH = 68;
    H = snap4(headerH + 36 + items.length * (stageH + 16) + 28);
    items.forEach((it, idx) => {
      const ratio = 1 - idx * (0.48 / Math.max(1, items.length - 1));
      const w = snap4((W - 144) * ratio);
      const x = snap4((W - w) / 2);
      const y = snap4(headerH + 28 + idx * (stageH + 16));
      body.push(`<rect x="${x}" y="${y}" width="${w}" height="${stageH}" rx="4" fill="${it.focal ? pal.panel : pal.bg}" stroke="${it.focal ? accent : pal.rule}" stroke-width="${it.focal ? 2 : 1}"/>`);
      body.push(`<text x="${W / 2}" y="${y + 28}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="15" font-weight="700" fill="${it.focal ? accent : pal.ink}">${esc(it.label.slice(0, 44))}</text>`);
      if (it.sub) body.push(`<text x="${W / 2}" y="${y + 50}" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="${pal.muted}">${esc(it.sub.slice(0, 56))}</text>`);
    });
  } else if (layout === "timeline") {
    const cols = items.length;
    const colW = snap4((W - 112) / cols);
    H = 340;
    const railY = 172;
    body.push(`<line x1="56" y1="${railY}" x2="${W - 56}" y2="${railY}" stroke="${pal.rule}" stroke-width="2"/>`);
    items.forEach((it, idx) => {
      const cx = snap4(56 + colW * idx + colW / 2);
      const boxW = Math.max(112, colW - 16);
      const bx = snap4(cx - boxW / 2);
      const top = idx % 2 === 0;
      const by = top ? railY - 56 : railY + 28;
      body.push(`<circle cx="${cx}" cy="${railY}" r="${it.focal ? 7 : 5}" fill="${it.focal ? accent : pal.panel}" stroke="${it.focal ? accent : pal.ink}" stroke-width="2"/>`);
      body.push(`<rect x="${bx}" y="${by}" width="${boxW}" height="88" rx="4" fill="${it.focal ? pal.panel : pal.bg}" stroke="${it.focal ? accent : pal.rule}" stroke-width="${it.focal ? 2 : 1}"/>`);
      body.push(`<text x="${bx + 12}" y="${by + 24}" font-family="ui-monospace, monospace" font-size="10" fill="${it.focal ? accent : pal.muted}">${pad2(it.id)}</text>`);
      body.push(`<text x="${bx + 12}" y="${by + 46}" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="${pal.ink}">${esc(it.label.slice(0, 18))}</text>`);
      if (it.sub) body.push(`<text x="${bx + 12}" y="${by + 68}" font-family="system-ui, sans-serif" font-size="11" fill="${pal.muted}">${esc(it.sub.slice(0, 22))}</text>`);
    });
  } else {
    // comparison
    const rowH = 56;
    H = snap4(headerH + 80 + items.length * (rowH + 12) + 32);
    const colW = snap4((W - 128) / 2);
    body.push(`<text x="64" y="${headerH + 36}" font-family="ui-monospace, monospace" font-size="11" letter-spacing="1.2" fill="${pal.muted}">BASELINE / BEFORE</text>`);
    body.push(`<text x="${64 + colW + 24}" y="${headerH + 36}" font-family="ui-monospace, monospace" font-size="11" letter-spacing="1.2" fill="${accent}">UPGRADED / AFTER</text>`);
    items.forEach((it, idx) => {
      const y = snap4(headerH + 52 + idx * (rowH + 12));
      body.push(`<rect x="48" y="${y}" width="${colW}" height="${rowH}" rx="4" fill="${pal.bg}" stroke="${pal.rule}" stroke-width="1"/>`);
      body.push(`<text x="64" y="${y + 33}" font-family="system-ui, sans-serif" font-size="13" fill="${pal.muted}">${esc(it.label.slice(0, 42))}</text>`);
      body.push(`<rect x="${48 + colW + 32}" y="${y}" width="${colW}" height="${rowH}" rx="4" fill="${it.focal ? pal.panel : pal.bg}" stroke="${it.focal ? accent : pal.rule}" stroke-width="${it.focal ? 2 : 1}"/>`);
      body.push(`<text x="${64 + colW + 32}" y="${y + 33}" font-family="system-ui, sans-serif" font-size="13" font-weight="700" fill="${it.focal ? accent : pal.ink}">${esc((it.sub || it.label).slice(0, 42))}</text>`);
    });
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}">${parts.join("")}${headerSvg()}${body.join("")}</svg>`;
  const standaloneHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>body{margin:0;padding:32px 16px;background:${pal.bg};color:${pal.ink};font-family:system-ui,-apple-system,sans-serif;display:grid;place-items:center}main{max-width:920px;width:100%}svg{width:100%;height:auto;display:block}</style></head><body><main>${svg}</main></body></html>`;
  return { svg, standaloneHtml, width: W, height: H, bg: pal.bg, items, title, layout };
}

function downloadSvgAsPng(svgText, width, height, bg, filename) {
  const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const c = document.createElement("canvas");
    c.width = width * scale; c.height = height * scale;
    const ctx2 = c.getContext("2d");
    ctx2.fillStyle = bg || "#F7F5F0";
    ctx2.fillRect(0, 0, c.width, c.height);
    ctx2.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    canvasDownload(c, filename);
  };
  img.onerror = () => { URL.revokeObjectURL(url); toast("PNG export requires a browser canvas."); };
  img.src = url;
}

T("Editorial Diagram Generator", "brand", "Generate crisp, zero-shadow HTML & SVG editorial diagrams on a 4px spatial grid — flowchart, architecture, sequence, funnel, timeline or comparison — export HTML, SVG or PNG.", [
  FIELD.select("layout", "Diagram type", "flowchart", [["flowchart", "Flowchart"], ["architecture", "Architecture"], ["sequence", "Sequence"], ["funnel", "Funnel"], ["timeline", "Timeline"], ["comparison", "Comparison"]]),
  FIELD.text("title", "Diagram title", DIAGRAM_PRESETS.flowchart.title),
  FIELD.text("subtitle", "Subtitle / grid eyebrow", DIAGRAM_PRESETS.flowchart.subtitle),
  FIELD.select("theme", "Surface theme", "light", [["light", "Light Paper (Zero Shadow)"], ["editorial", "Warm Editorial"], ["dark", "Void Dark"]]),
  FIELD.color("accent", "Focal accent colour (max 2 highlights)", "#ff3b1d"),
  FIELD.textarea("nodes", "Nodes / steps (prefix * for focal accent, max 2; use | for sublabel or :: for comparison)", DIAGRAM_PRESETS.flowchart.nodes, { rows: 6 })
], (v) => {
  const d = buildEditorialDiagram(v);
  const presetBtns = Object.keys(DIAGRAM_PRESETS).map((k) => `<button type="button" class="chip ${d.layout === k ? "chip--active" : ""}" data-diag-preset="${k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join("");
  const focalInfo = d.items.filter((x) => x.focal).length;
  return {
    text: `Editorial ${d.layout} diagram (${d.width}×${d.height}px, 4px spatial grid, zero shadows, ${d.items.length} nodes, ${focalInfo}/2 focal accents).`,
    html: `<div class="ncw-preset-row" role="group" aria-label="Diagram presets">${presetBtns}</div><div class="ncw-diag-stage">${d.svg}</div>`,
    actions: [
      { label: "Download SVG", run: () => downloadText("editorial-diagram.svg", d.svg, "image/svg+xml;charset=utf-8") },
      { label: "Download HTML", run: () => downloadText("editorial-diagram.html", d.standaloneHtml, "text/html;charset=utf-8") },
      { label: "Download PNG (2×)", run: () => downloadSvgAsPng(d.svg, d.width, d.height, d.bg, "editorial-diagram.png") },
      { label: "Copy SVG", run: () => copyText(d.svg, "SVG markup copied") }
    ]
  };
}, {
  keywords: "diagram design editorial flowchart architecture sequence funnel timeline comparison svg html png 4px grid zero shadow",
  mount(root, ctx) {
    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-diag-preset]");
      if (!btn) return;
      const key = btn.dataset.diagPreset;
      const preset = DIAGRAM_PRESETS[key];
      if (!preset) return;
      const set = (k, val) => { const el = $(`[data-field="${k}"]`, root); if (el) el.value = val; };
      set("layout", key);
      set("title", preset.title);
      set("subtitle", preset.subtitle);
      set("nodes", preset.nodes);
      ctx.run();
    });
  }
});

/* ---------- Tool 121: AI Prose Humanizer (inspired by blader/humanizer) ---------- */
const HUMANIZER_RULES = [
  { kind: "Filler opener", re: /\bIn today'?s (?:fast-paced|ever-evolving|digital|modern) (?:world|landscape|era),?\s*/gi, rep: "" },
  { kind: "Filler phrase", re: /\bIt is (?:important|worth) noting that\s*/gi, rep: "" },
  { kind: "Filler phrase", re: /\bNeedless to say,?\s*/gi, rep: "" },
  { kind: "Sign-off fluff", re: /(?:^|\n|\.\s*)(?:In conclusion,|To summarize,|Ultimately,|All in all,)\s*/gi, rep: " " },
  { kind: "Sign-off fluff", re: /\s*I hope this helps!?/gi, rep: "" },
  { kind: "Meta-commentary", re: /\bIn this (?:comprehensive |detailed )?(?:guide|article|post), we will (?:explore|delve into|discuss|examine)\s+/gi, rep: "Here is how to " },
  { kind: "Meta-commentary", re: /\bLet'?s dive (?:right )?in\.?\s*/gi, rep: "" },
  { kind: "Buzzword", re: /\bdelve into\b/gi, rep: "examine" },
  { kind: "Buzzword", re: /\bleveraging\b/gi, rep: "using" },
  { kind: "Buzzword", re: /\bleverage\b/gi, rep: "use" },
  { kind: "Buzzword", re: /\butilize\b/gi, rep: "use" },
  { kind: "Buzzword", re: /\butilizing\b/gi, rep: "using" },
  { kind: "Buzzword", re: /\bcutting-edge\b/gi, rep: "modern" },
  { kind: "Buzzword", re: /\bgame-changer\b/gi, rep: "major shift" },
  { kind: "Buzzword", re: /\brevolutionize\b/gi, rep: "change" },
  { kind: "Buzzword", re: /\bseamless(?:ly)?\b/gi, rep: "smooth" },
  { kind: "Buzzword", re: /\brobust\b/gi, rep: "reliable" },
  { kind: "Buzzword", re: /\bholistic\b/gi, rep: "complete" },
  { kind: "Buzzword", re: /\btapestry\b/gi, rep: "mix" },
  { kind: "Buzzword", re: /\btestament to\b/gi, rep: "proof of" },
  { kind: "Buzzword", re: /\bparamount\b/gi, rep: "essential" },
  { kind: "Buzzword", re: /\bplethora of\b/gi, rep: "many" },
  { kind: "Buzzword", re: /\bmyriad(?: of)?\b/gi, rep: "many" },
  { kind: "Buzzword", re: /\bembark on\b/gi, rep: "start" },
  { kind: "Buzzword", re: /\belevate\b/gi, rep: "improve" },
  { kind: "Buzzword", re: /\bfoster\b/gi, rep: "build" },
  { kind: "Wordiness", re: /\bin order to\b/gi, rep: "to" },
  { kind: "Wordiness", re: /\bdue to the fact that\b/gi, rep: "because" },
  { kind: "Wordiness", re: /\ba wide range of\b/gi, rep: "many" },
  { kind: "Transition bloat", re: /\b(Furthermore|Moreover|Additionally),\s+/gi, rep: "Also, " }
];

function protectSpans(input) {
  const tokens = [];
  const stash = (m) => {
    const key = `__NCW_KEEP_${tokens.length}__`;
    tokens.push(m);
    return key;
  };
  let text = String(input || "");
  text = text.replace(/^---\r?\n[\s\S]*?\r?\n---/m, stash);
  text = text.replace(/```[\s\S]*?```/g, stash);
  text = text.replace(/`[^`\n]+`/g, stash);
  text = text.replace(/https?:\/\/[^\s)>\]]+/g, stash);
  text = text.replace(/(?:₹|\$|€|£)?\b\d[\d.,–-]*%?\b/g, stash);
  return { masked: text, restore: (s) => String(s).replace(/__NCW_KEEP_(\d+)__/g, (_, i) => tokens[Number(i)] ?? "") };
}

function humanizeDraft(raw, tone = "editorial") {
  const { masked, restore } = protectSpans(raw);
  const hits = [];
  let clean = masked;

  for (const rule of HUMANIZER_RULES) {
    clean = clean.replace(rule.re, (m) => {
      hits.push({ kind: rule.kind, match: restore(m).trim() });
      return rule.rep;
    });
  }
  if (tone === "casual" || tone === "founder") {
    clean = clean.replace(/\bdo not\b/gi, "don't").replace(/\bcannot\b/gi, "can't").replace(/\bit is\b/gi, "it's");
  }
  clean = clean
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ ([.,!?;:])/g, "$1")
    .replace(/(^|\n|[.!?]\s+)([a-z])/g, (_, pre, ch) => pre + ch.toUpperCase())
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const restored = restore(clean);
  const sents = sentencesOf(restored);
  const starters = sents.map((s) => (s.split(/\s+/)[0] || "").toLowerCase());
  let repeatedStarts = 0;
  for (let i = 1; i < starters.length; i++) if (starters[i] && starters[i] === starters[i - 1]) repeatedStarts++;

  let highlighted = esc(masked);
  for (const rule of HUMANIZER_RULES) {
    highlighted = highlighted.replace(rule.re, (m) => `<mark class="ncw-hum-mark" title="${esc(rule.kind)}">${m}</mark>`);
  }
  highlighted = restore(highlighted);

  const score = Math.min(100, hits.length * 14 + repeatedStarts * 10);
  return { original: raw, cleaned: restored, highlighted, hits, repeatedStarts, score, sents: sents.length };
}

const HUMANIZER_SAMPLE = `In today's fast-paced digital landscape, it is worth noting that leveraging cutting-edge workflows can revolutionize how teams ship $1,200 launches.

In this comprehensive guide, we will explore a wide range of robust strategies in order to elevate your content at https://natwarrathore.in/tools/. Furthermore, keeping code snippets like \`npm run build\` intact is paramount.

In conclusion, I hope this helps!`;

T("AI Prose Humanizer", "ai", "Detect & highlight AI writing tells (filler openers, buzzwords, meta-commentary, cadence loops) and rewrite cleanly in-browser — preserves code blocks, numbers, metadata and URLs.", [
  FIELD.textarea("draft", "Paste draft text (Markdown, code blocks, numbers & URLs stay untouched)", HUMANIZER_SAMPLE, { rows: 7 }),
  FIELD.select("tone", "Tone preset", "editorial", [["editorial", "Direct Editorial"], ["founder", "Founder First-Person"], ["technical", "Crisp Technical"], ["casual", "Conversational"]]),
  FIELD.select("audience", "Audience", "founders", [["founders", "Founders & Business Owners"], ["developers", "Engineers & Builders"], ["clients", "Studio Clients"], ["general", "General Readers"]])
], (v) => {
  const raw = String(v.draft || "").trim();
  if (!raw) throw new Error("Paste a draft above to scan for AI patterns and humanize it.");
  const res = humanizeDraft(raw, v.tone);
  const ol = CWOllama.getConfig();
  const tellLabel = res.score >= 50 ? "High AI Tells" : res.score >= 20 ? "Moderate Tells" : "Clean Human Prose";
  const pillCls = res.score >= 20 ? "ncw-hum-pill--warn" : "ncw-hum-pill--ok";
  const olStatus = ol.connected && ol.model ? `Local Ollama ready: ${ol.model}` : "Rule-based mode (optional Local Ollama offline)";
  const html = `
    <div class="ncw-hum-metrics">
      <span class="ncw-hum-pill ${pillCls}">AI Tell Score: ${res.score}/100 (${tellLabel})</span>
      <span class="ncw-hum-pill">${res.hits.length} patterns caught</span>
      <span class="ncw-hum-pill">${res.repeatedStarts} repeated openers</span>
      <span class="ncw-hum-pill">${esc(olStatus)}</span>
    </div>
    <div class="ncw-hum-grid">
      <div class="ncw-hum-pane"><h5>Original (AI Tells Highlighted)</h5><div class="ncw-hum-prose">${res.highlighted}</div></div>
      <div class="ncw-hum-pane"><h5>Humanized Output (Code/URLs/Numbers Locked)</h5><div class="ncw-hum-prose" data-hum-out>${esc(res.cleaned)}</div></div>
    </div>`;
  return {
    text: res.cleaned,
    html,
    actions: [
      { label: "Copy humanized text", run: () => copyText(res.cleaned, "Humanized prose copied") },
      { label: "Download .md", run: () => downloadText("humanized-draft.md", res.cleaned, "text/markdown;charset=utf-8") },
      {
        label: ol.connected && ol.model ? `Polish with Ollama (${ol.model})` : "Polish with Local Ollama",
        run: async (vals, ctx) => {
          const cfg = CWOllama.getConfig();
          if (!cfg.model) {
            const probed = await CWOllama.listModels();
            if (!probed.ok || !probed.model) { toast("Start Ollama locally & connect in Local AI Ollama Connector first."); return; }
          }
          const { masked, restore } = protectSpans(res.cleaned);
          const outEl = $("[data-hum-out]", ctx.outputEl);
          if (outEl) outEl.textContent = "Rewriting locally via Ollama…";
          const gen = await CWOllama.generate({
            system: `Rewrite in a ${vals.tone || "editorial"} voice for ${vals.audience || "founders"}. Keep every __NCW_KEEP_N__ token verbatim. Output only the rewritten prose.`,
            prompt: masked
          });
          const finalProse = restore(gen.text || masked);
          if (outEl) outEl.textContent = finalProse;
          lastOutputText = finalProse;
          toast(`Polished locally with ${gen.model}`);
        }
      }
    ]
  };
}, { keywords: "humanizer ai prose rewrite detector buzzwords filler diff markdown code preserve ollama" });

/* ---------- Tool 122: Local AI (Ollama) Connector & Model Runner ---------- */
const OLLAMA_CORS_CMD = 'OLLAMA_ORIGINS="https://natwarrathore.in,http://localhost:*" ollama serve';

T("Local AI Ollama Connector", "ai", "Connect privately from your browser to local Ollama (localhost:11434) — inspect installed models, test prompts, and power Humanizer & OpenMontage locally.", [
  FIELD.text("endpoint", "Local Ollama endpoint (loopback only)", CWOllama.getConfig().url || "http://localhost:11434"),
  FIELD.text("model", "Active model (auto-filled when connected)", CWOllama.getConfig().model || "qwen2.5:7b"),
  FIELD.textarea("system", "System instruction (optional)", "Answer concisely in plain English. Keep numbers and facts accurate.", { rows: 2 }),
  FIELD.textarea("prompt", "Private local prompt", "Give 3 short, concrete Instagram Reel hooks for a dental clinic in Hisar.", { rows: 4 })
], (v) => {
  const cfg = CWOllama.getConfig();
  const safeUrl = CWOllama.normalizeLocalUrl(v.endpoint || cfg.url);
  if (v.model) CWOllama.setActiveModel(v.model);
  const modelsHtml = cfg.models.length
    ? cfg.models.map((m) => `<button type="button" class="chip ${cfg.model === m ? "chip--active" : ""}" data-ollama-pick="${esc(m)}">${esc(m)}</button>`).join("")
    : `<span class="ncw-hum-pill">No models detected yet — start Ollama with CORS enabled below</span>`;
  const statusPill = cfg.connected
    ? `<span class="ncw-hum-pill ncw-hum-pill--ok">Connected · ${cfg.models.length} local model${cfg.models.length === 1 ? "" : "s"}</span>`
    : `<span class="ncw-hum-pill ncw-hum-pill--warn">Offline / Not Connected (${esc(cfg.lastError || "click Connect to probe")})</span>`;
  const html = `
    <div class="ncw-ollama-card">
      <div class="ncw-ollama-head">
        ${statusPill}
        <button type="button" class="btn btn--tonal btn--small" data-ollama-connect>Connect &amp; Refresh Models</button>
      </div>
      <div class="ncw-ollama-models" data-ollama-models>${modelsHtml}</div>
      <p class="ncw-tool-desc">Active model shared with <strong>AI Prose Humanizer</strong> &amp; <strong>OpenMontage Studio</strong>: <code data-ollama-active>${esc(CWOllama.getConfig().model || "none selected")}</code></p>
      <div class="ncw-code-box" data-ollama-reply>Click <strong>Run Local Prompt</strong> below when Ollama is running on ${esc(safeUrl)}. Nothing ever leaves your machine.</div>
      <details>
        <summary>CORS setup for macOS / Linux / Windows</summary>
        <pre class="ncw-code-box">${esc(OLLAMA_CORS_CMD)}</pre>
        <p class="ncw-tool-desc">Windows PowerShell: <code>$env:OLLAMA_ORIGINS="https://natwarrathore.in,http://localhost:*"; ollama serve</code></p>
      </details>
    </div>`;
  return {
    text: `Ollama endpoint: ${safeUrl}\nStatus: ${cfg.connected ? `Connected (${cfg.models.length} models)` : "Offline (graceful local fallback active)"}\nActive model: ${CWOllama.getConfig().model || "(not set)"}\nCORS command: ${OLLAMA_CORS_CMD}`,
    html,
    actions: [
      {
        label: "Run Local Prompt",
        run: async (vals, ctx) => {
          const replyEl = $("[data-ollama-reply]", ctx.outputEl);
          if (replyEl) replyEl.textContent = "Generating locally…";
          const res = await CWOllama.generate({ url: vals.endpoint, model: vals.model, system: vals.system, prompt: vals.prompt });
          if (replyEl) replyEl.textContent = res.text || "(empty response)";
          lastOutputText = res.text || "";
          toast(`Generated locally via ${res.model} (${res.durationMs} ms)`);
        }
      },
      { label: "Copy CORS command", run: () => copyText(OLLAMA_CORS_CMD, "CORS command copied") }
    ]
  };
}, {
  keywords: "ollama local ai llm deepseek qwen gemma llama localhost 11434 cors private offline model runner",
  mount(root, ctx) {
    const refresh = async () => {
      const ep = $(`[data-field="endpoint"]`, root)?.value;
      const res = await CWOllama.listModels(ep);
      if (res.ok && res.model) {
        const mEl = $(`[data-field="model"]`, root);
        if (mEl && !mEl.value) mEl.value = res.model;
      }
      ctx.run();
    };
    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-ollama-connect]")) { refresh(); return; }
      const pickBtn = e.target.closest("[data-ollama-pick]");
      if (pickBtn) {
        const name = pickBtn.dataset.ollamaPick;
        CWOllama.setActiveModel(name);
        const mEl = $(`[data-field="model"]`, root);
        if (mEl) mEl.value = name;
        ctx.run();
        toast(`Active Ollama model: ${name}`);
      }
    });
  }
});

/* ---------- Tool 123: OpenMontage Studio Brief & Pipeline Builder ---------- */
function buildOpenMontagePipeline(v) {
  const idea = String(v.idea || "").trim();
  if (!idea) throw new Error("Enter a plain-language video idea or reference concept first.");
  const format = String(v.format || "9:16 Reels");
  const dur = clamp(num(v.duration, 60), 15, 600);
  const ratio = format.includes("9:16") ? "1080x1920" : "1920x1080";
  const fps = format.includes("Ad Film") ? 24 : 30;
  const pacingMap = { fast: "1.5–2.5s average cut", balanced: "3–5s average cut", cinematic: "5–8s story hold" };
  const hookNote = {
    result: "Open frame 1 on the finished transformation or proof metric before any intro.",
    problem: "Call out the exact costly mistake in the first 2 seconds, then show the fix.",
    contrarian: "Start with a clear pattern interrupt challenging the common myth.",
    demo: "Show raw-to-final side-by-side motion proof in the opening 2 seconds."
  }[v.hook] || "Lead with immediate visual proof in the first 2 seconds.";

  const scenes = [
    { id: "S01", time: `00:00–00:${pad2(Math.min(5, Math.round(dur * 0.08)))}`, role: "Hook", visual: `${v.visual} — opening focal proof frame (${ratio})`, caption: "2–4 bold words inside center safe zone", audio: "Punch riser + crisp opening line" },
    { id: "S02", time: `00:${pad2(Math.min(5, Math.round(dur * 0.08)))}–00:${pad2(Math.round(dur * 0.35))}`, role: "Problem & Context", visual: "B-roll cutaways matching voiceover beats", caption: `${v.captions} treatment`, audio: `${v.audio}` },
    { id: "S03", time: `00:${pad2(Math.round(dur * 0.35))}–00:${pad2(Math.round(dur * 0.78))}`, role: "Core Proof / Payoff", visual: "Step-by-step product/process reveal + callout labels", caption: "Highlight numbers & key outcomes", audio: "Music lift (+3 dB) between lines" },
    { id: "S04", time: `00:${pad2(Math.round(dur * 0.78))}–${pad2(Math.floor(dur / 60))}:${pad2(dur % 60)}`, role: "Direct CTA", visual: "End card with offer, handle & next step", caption: "Clear single action (WhatsApp / Save / Subscribe)", audio: "Clean tail out at -1 dBTP" }
  ];

  const pipeline = {
    studio: "OpenMontage Studio",
    repo: "https://github.com/OpenMontageInc/OpenMontage",
    project: {
      idea,
      format,
      resolution: ratio,
      fps,
      duration_seconds: dur,
      pacing: pacingMap[v.pacing] || pacingMap.fast,
      hook_style: v.hook,
      visual_treatment: v.visual,
      captions: v.captions,
      audio_design: v.audio
    },
    stages: {
      research: { audience_promise: idea, angle_hook: hookNote, deliverables: ["3 competitor hooks", "1 primary viewer outcome", "verified proof facts"] },
      script: { word_budget: Math.round(dur * 2.3), structure: ["01 Hook (2s)", "02 Context", "03 Proof", "04 Single CTA"], hook_line: hookNote },
      scene_plan: scenes,
      assets: { aspect_ratio: ratio, safe_zones: format.includes("9:16") ? "Keep top 14% / bottom 24% clear" : "16:9 title-safe 90%", required: ["A-roll / base footage", "Topical B-roll plates", "Vector logo + brand palette", "Licensed music + SFX"] },
      edit: { cut_rhythm: pacingMap[v.pacing] || pacingMap.fast, captions: v.captions, audio_target: "-14 LUFS / -1 dBTP peak", music_ducking: "-16 dB under speech" },
      compose: { target_app: "OpenMontage Studio Desktop", render_mode: "Local desktop composition (zero server upload)", export_preset: `H.264 MP4 · ${ratio} · ${fps}fps` }
    }
  };

  const q = (s) => JSON.stringify(String(s ?? ""));
  const yaml = [
    `studio: ${q(pipeline.studio)}`,
    `repo: ${q(pipeline.repo)}`,
    `project:`,
    `  idea: ${q(idea)}`,
    `  format: ${q(format)}`,
    `  resolution: ${q(ratio)}`,
    `  fps: ${fps}`,
    `  duration_seconds: ${dur}`,
    `  pacing: ${q(pipeline.project.pacing)}`,
    `  hook_style: ${q(v.hook)}`,
    `  visual_treatment: ${q(v.visual)}`,
    `  captions: ${q(v.captions)}`,
    `  audio_design: ${q(v.audio)}`,
    `stages:`,
    `  research:`,
    `    angle_hook: ${q(hookNote)}`,
    `  script:`,
    `    word_budget: ${pipeline.stages.script.word_budget}`,
    `  scene_plan:`,
    ...scenes.map((s) => `    - id: ${s.id}\n      time: ${q(s.time)}\n      role: ${q(s.role)}\n      visual: ${q(s.visual)}\n      caption: ${q(s.caption)}\n      audio: ${q(s.audio)}`),
    `  assets:`,
    `    aspect_ratio: ${q(ratio)}`,
    `    safe_zones: ${q(pipeline.stages.assets.safe_zones)}`,
    `  edit:`,
    `    cut_rhythm: ${q(pipeline.stages.edit.cut_rhythm)}`,
    `    audio_target: ${q(pipeline.stages.edit.audio_target)}`,
    `  compose:`,
    `    render_mode: ${q(pipeline.stages.compose.render_mode)}`,
    `    export_preset: ${q(pipeline.stages.compose.export_preset)}`
  ].join("\n");

  const markdown = [
    `# OpenMontage Studio Production Brief`,
    ``,
    `- **Concept:** ${idea}`,
    `- **Format:** ${format} (${ratio} @ ${fps}fps, ${dur}s)`,
    `- **Pacing:** ${pipeline.project.pacing} · **Hook:** ${v.hook}`,
    `- **Visual:** ${v.visual} · **Captions:** ${v.captions} · **Audio:** ${v.audio}`,
    ``,
    `## 1. Research`,
    `- ${hookNote}`,
    ``,
    `## 2. Script (~${pipeline.stages.script.word_budget} words)`,
    `- Structure: ${pipeline.stages.script.structure.join(" → ")}`,
    ``,
    `## 3. Scene Plan`,
    ...scenes.map((s) => `- **${s.id} (${s.time}) ${s.role}:** ${s.visual} | Captions: ${s.caption} | Audio: ${s.audio}`),
    ``,
    `## 4. Assets`,
    `- ${pipeline.stages.assets.required.join(", ")}`,
    ``,
    `## 5. Edit`,
    `- Cut rhythm: ${pipeline.stages.edit.cut_rhythm}; Loudness: ${pipeline.stages.edit.audio_target}; Music ducking: ${pipeline.stages.edit.music_ducking}`,
    ``,
    `## 6. Compose (Desktop)`,
    `- Open in OpenMontage Studio desktop (${pipeline.repo}) — ${pipeline.stages.compose.export_preset}`
  ].join("\n");

  return { pipeline, yaml, markdown, json: JSON.stringify(pipeline, null, 2), scenes, ratio, fps, dur, hookNote };
}

T("OpenMontage Studio Brief & Pipeline Builder", "creator", "Turn a plain-language video idea into a 6-stage OpenMontage Studio production pipeline (research → script → scene_plan → assets → edit → compose) in YAML, Markdown & JSON.", [
  FIELD.textarea("idea", "Plain-language video idea or reference concept", "60-second launch reel for a dental implant clinic in Hisar showing before/after patient confidence, 3D crown visual, and a WhatsApp booking CTA.", { rows: 3 }),
  FIELD.select("format", "Output format", "9:16 Reels", [["9:16 Reels", "9:16 Reels / Shorts"], ["16:9 YouTube", "16:9 YouTube"], ["Explainer", "Explainer (16:9)"], ["Product Demo", "Product Demo"], ["Ad Film", "Commercial Ad Film"]]),
  FIELD.select("duration", "Target duration", "60", [["30", "30 seconds"], ["45", "45 seconds"], ["60", "60 seconds"], ["120", "2 minutes"], ["300", "5 minutes"]]),
  FIELD.select("pacing", "Cut pacing", "fast", [["fast", "Fast (1.5–2.5s cuts)"], ["balanced", "Balanced (3–5s cuts)"], ["cinematic", "Cinematic (5–8s holds)"]]),
  FIELD.select("hook", "Hook style", "result", [["result", "Result First"], ["problem", "Problem → Fix"], ["contrarian", "Pattern Interrupt"], ["demo", "Live Visual Proof"]]),
  FIELD.select("visual", "Visual treatment", "hybrid", [["hybrid", "Live Shoot + Motion Graphics"], ["motion", "Typography & 3D Product Motion"], ["talking-head", "Talking Head + B-Roll"], ["faceless", "Faceless Stock/AI B-Roll + VO"]]),
  FIELD.select("captions", "Caption style", "bold-kinetic", [["bold-kinetic", "Bold Kinetic Word-Highlight"], ["clean-subs", "Clean Bottom Subtitles"], ["bilingual", "Bilingual English / Hindi"], ["none", "Clean Master (No Burned Subs)"]]),
  FIELD.select("audio", "Voiceover & sound design", "vo-ducked", [["vo-ducked", "Voiceover + Ducked Music (-16 dB) + SFX"], ["founder-sync", "Founder Mic + Ambient Bed + Risers"], ["music-led", "Beat-Synced Music + Title Cards"]])
], (v) => {
  const om = buildOpenMontagePipeline(v);
  const ol = CWOllama.getConfig();
  const stageCards = [
    { k: "01 · research", t: "Research & Hook", b: om.hookNote },
    { k: "02 · script", t: `Script (~${om.pipeline.stages.script.word_budget} words)`, b: om.pipeline.stages.script.structure.join(" → ") },
    { k: "03 · scene_plan", t: `${om.scenes.length} Timed Scenes`, b: `<ul>${om.scenes.map((s) => `<li><strong>${esc(s.time)}</strong> ${esc(s.role)}: ${esc(s.visual)}</li>`).join("")}</ul>` },
    { k: "04 · assets", t: `Assets (${om.ratio})`, b: om.pipeline.stages.assets.required.join(" · ") },
    { k: "05 · edit", t: "Edit & Mix", b: `${om.pipeline.stages.edit.cut_rhythm} · ${om.pipeline.stages.edit.audio_target}` },
    { k: "06 · compose", t: "Local Desktop Compose", b: `${om.pipeline.stages.compose.export_preset} — rendered locally in OpenMontage Studio` }
  ];
  const html = `
    <div class="ncw-om-setup">
      <div class="ncw-ollama-head">
        <strong>OpenMontage Studio Desktop Pipeline</strong>
        <a class="btn btn--tonal btn--small" href="https://github.com/OpenMontageInc/OpenMontage" target="_blank" rel="noopener noreferrer">OpenMontage GitHub ↗</a>
      </div>
      <p class="ncw-tool-desc">All planning runs in your browser with zero server video rendering. Export <code>openmontage-pipeline.yaml</code> (or JSON/Markdown) and compose locally in the desktop app.</p>
    </div>
    <div class="ncw-om-stages">${stageCards.map((c) => `<div class="ncw-om-stage"><p class="ncw-om-stage__kicker">${esc(c.k)}</p><h5 class="ncw-om-stage__title">${esc(c.t)}</h5><div data-om-body>${c.b.startsWith("<ul>") ? c.b : `<p>${esc(c.b)}</p>`}</div></div>`).join("")}</div>`;
  return {
    text: om.yaml,
    html,
    actions: [
      { label: "Download YAML", run: () => downloadText("openmontage-pipeline.yaml", om.yaml, "application/x-yaml;charset=utf-8") },
      { label: "Download Markdown", run: () => downloadText("openmontage-brief.md", om.markdown, "text/markdown;charset=utf-8") },
      { label: "Download JSON", run: () => downloadText("openmontage-pipeline.json", om.json, "application/json;charset=utf-8") },
      {
        label: ol.connected && ol.model ? `Expand Script via Ollama (${ol.model})` : "Expand Script via Local Ollama",
        run: async (vals, ctx) => {
          const cfg = CWOllama.getConfig();
          if (!cfg.model) {
            const probed = await CWOllama.listModels();
            if (!probed.ok || !probed.model) { toast("Start Ollama locally & connect in Local AI Ollama Connector first."); return; }
          }
          const gen = await CWOllama.generate({
            system: "You are a senior commercial video director. Write a tight spoken script + shot notes matching the exact duration.",
            prompt: `Format: ${vals.format}, Duration: ${vals.duration}s, Hook: ${vals.hook}, Visual: ${vals.visual}. Idea: ${vals.idea}`
          });
          const pre = $(".ncw-output-text", ctx.outputEl);
          if (pre && gen.text) {
            const combined = `${om.yaml}\n\n# --- Local Ollama Script Draft (${gen.model}) ---\n${gen.text}`;
            pre.textContent = combined;
            lastOutputText = combined;
          }
          toast(`Script expanded locally via ${gen.model}`);
        }
      }
    ]
  };
}, { keywords: "openmontage studio video brief pipeline yaml markdown json script scene plan edit compose reels youtube" });

window.NCW_TOOLS = TOOLS;
window.CWTools = { tools: TOOLS, categories: NCW_CATEGORIES, openTool, closeTool, findTool, filterTools, renderTools, popular: [...NCW_POPULAR], iconSvg: toolIconSvg };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initTools, { once: true }); else initTools();
