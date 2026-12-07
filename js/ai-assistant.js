/* ==========================================================================
   Creative World — AI Assistant
   Offline-first intent engine (answers services, turnaround, tools and
   guides, opens tools/articles, builds a WhatsApp handoff summary) with
   optional user-configured OpenAI-compatible / OpenRouter endpoint support.
   The API key, if provided, lives only in this browser's localStorage.
   ========================================================================== */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const panel = $("#ai-panel");
const messagesEl = $("#ai-messages");
const chipsEl = $("#ai-chips");
const form = $("#ai-form");
const input = $("#ai-input");
const dockBtn = $("#dock-ai");
const closeBtn = $("#ai-close");
const miniBtn = $("#ai-mini");
const CONFIG_KEY = "cw-ai-config";
const historyLog = [];
let typingEl = null;

const QUICK_CHIPS = [
  { label: "Services & Turnaround", prompt: "What services do you offer and how fast is turnaround?" },
  { label: "100 Free Tools", prompt: "Show me the most useful free tools for a creator." },
  { label: "AI Photo & Video Tools", prompt: "Which AI tools help with photos, video prompts and captions?" },
  { label: "GST & Business Calculators", prompt: "Open or recommend a GST calculator." },
  { label: "Construction Calculators", prompt: "Do you have construction or area calculators?" },
  { label: "SEO Tools", prompt: "Which SEO and schema tools should I use?" },
  { label: "Logo Design", prompt: "I need a logo. What is included and how long does it take?" },
  { label: "Get a Quote", prompt: "I want a free quote. Help me prepare a WhatsApp brief." }
];

function getConfig() {
  try { return JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}"); } catch { return {}; }
}
function setConfig(cfg) { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch {} }

function servicesKnowledge() {
  const list = window.CWServices?.services || [
    { title: "Logo & Brand Identity", turnaround: "3–5 days" },
    { title: "Instagram Reels & Shorts", turnaround: "24–48 hours" },
    { title: "YouTube Video Editing", turnaround: "2–4 days" },
    { title: "AI Video & Avatars", turnaround: "2–5 days" }
  ];
  return list.map((s) => `• ${s.title} — ${s.turnaround}`).join("\n");
}

function scoreText(query, fields) {
  const q = query.toLowerCase(); let score = 0;
  fields.forEach((f) => { const t = String(f || "").toLowerCase(); if (t === q) score += 40; if (t.includes(q)) score += 18; q.split(/\s+/).filter((w) => w.length > 2).forEach((w) => { if (t.includes(w)) score += 4; }); });
  return score;
}
function recommendTools(query, limit = 3) {
  const tools = window.CWTools?.tools || [];
  return tools.map((t) => ({ t, score: scoreText(query, [t.name, t.desc, t.keywords, t.cat]) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.t);
}
function recommendArticles(query, limit = 2) {
  const arts = window.CWBlogs?.articles || [];
  return arts.map((a) => ({ a, score: scoreText(query, [a.title, a.excerpt, a.topic, a.audience, a.angle, a.tags.join(" ")]) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.a);
}

function addMessage(role, text, actions = []) {
  if (!messagesEl) return null;
  const wrap = document.createElement("div");
  wrap.className = `ai-msg ${role === "user" ? "ai-msg-user" : "ai-msg-assistant"}`;
  const bubble = document.createElement("p"); bubble.textContent = text; wrap.appendChild(bubble);
  if (actions.length) {
    const row = document.createElement("div"); row.className = "ai-actions";
    actions.forEach((a) => {
      const b = document.createElement("button"); b.type = "button"; b.className = `btn ${a.primary ? "btn--primary" : "btn--tonal"} btn--small`; b.textContent = a.label;
      b.addEventListener("click", () => a.onClick?.());
      row.appendChild(b);
    });
    wrap.appendChild(row);
  }
  messagesEl.appendChild(wrap);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return wrap;
}
function showTyping(show = true) {
  if (show && !typingEl) { typingEl = addMessage("assistant", "Thinking…"); }
  if (!show && typingEl) { typingEl.remove(); typingEl = null; }
}
function toolActions(tools) { return tools.map((t) => ({ label: `Open: ${t.name}`, onClick: () => { closePanel(); window.CWTools?.openTool(t.id); } })); }
function articleActions(arts) { return arts.map((a) => ({ label: `Read: ${a.title.length > 42 ? a.title.slice(0, 42) + "…" : a.title}`, onClick: () => { closePanel(); window.CWBlogs?.openArticle(a.id); } })); }
function whatsappSummary() {
  const userLines = historyLog.filter((h) => h.role === "user").slice(-5).map((h) => `- ${h.text}`).join("\n");
  return `Hi Natwar, I used the Creative World AI assistant.\n\nMy questions:\n${userLines || "- General enquiry"}\n\nPlease help me with the next step.`;
}
function handoffAction(primary = true) { return { label: "Continue on WhatsApp", primary, onClick: () => window.open("https://wa.me/919241111191?text=" + encodeURIComponent(whatsappSummary()), "_blank", "noopener") }; }

function offlineAnswer(raw) {
  const q = raw.toLowerCase();
  const has = (...words) => words.some((w) => q.includes(w));

  if (/^(hi|hello|hey|namaste)\b/.test(q.trim())) {
    return { text: "Namaste! Tell me your goal — a logo, reels, YouTube edits, AI video, or a business/SEO tool — and I’ll point you to the right service, tool or guide.", actions: [{ label: "See services", onClick: () => { closePanel(); document.getElementById("services")?.scrollIntoView({ behavior: "smooth" }); } }, handoffAction(false)] };
  }
  if (has("construct", "brick", "concrete", "cement", "tile calcul", "paint calcul", "steel", "carpet area", "bigha", "kanal", "marla")) {
    const tools = recommendTools("unit converter print px cm mm", 2);
    return { text: "This 100-tool set focuses on design, video, marketing, AI and agency calculators. For measurement work, the Unit Converter (px/pt/in/cm/mm at 72/150/300 DPI) is the closest match and works instantly. If you need a site estimate, describe the room/plot on WhatsApp and Natwar will scope it.", actions: [...toolActions(tools), handoffAction(false)] };
  }
  if (has("gst", "tax invoice", "invoice calcul")) {
    const tools = recommendTools("GST tax split invoice", 3);
    return { text: "Use the GST Invoice & Tax Split Calculator: enter the taxable subtotal and rate, and it separates CGST+SGST for intra-state supplies or IGST for inter-state, with the amount in Indian words.", actions: [...toolActions(tools), handoffAction(false)] };
  }
  if (has("seo", "schema", "sitemap", "robots", "meta tag", "open graph", "canonical", "keyword")) {
    const tools = recommendTools("SEO schema sitemap meta", 3);
    const arts = recommendArticles("technical SEO website speed schema", 2);
    return { text: "For SEO, start with the SERP previewer (title/description length), generate Open Graph/Twitter tags, then add JSON-LD schema. Finish with robots.txt/sitemap and canonical rules before submitting the sitemap in Search Console.", actions: [...toolActions(tools), ...articleActions(arts)] };
  }
  if (has("logo", "brand identity", "branding")) {
    const tools = recommendTools("logo brand palette contrast", 3);
    const arts = recommendArticles("logo design brand identity", 2);
    return { text: `Logo & brand identity takes 3–5 days and includes 2–3 concepts, palette/typography guidance and AI/SVG/PNG source files. Revisions are included. Available turnaround:\n${servicesKnowledge()}`, actions: [...toolActions(tools), ...articleActions(arts), handoffAction(false)] };
  }
  if (has("price", "cost", "quote", "charge", "rate", "budget", "gst invoice")) {
    const tools = recommendTools("quote rate card retainer", 2);
    return { text: "Every project is quoted upfront after a short brief (service, quantity/length, deadline). Typical ranges: Reels 24–48h, YouTube 2–4 days, Logo 3–5 days. Send a WhatsApp brief and Natwar will confirm the exact price before any work starts — nothing is charged here.", actions: [...toolActions(tools), handoffAction()] };
  }
  if (has("turnaround", "how long", "how fast", "delivery time", "deadline")) {
    return { text: `Current turnaround guide:\n${servicesKnowledge()}\n\nRevisions are included on every project. Urgent slots are often possible — mention your date in the brief.`, actions: [handoffAction(false)] };
  }
  if (has("youtube", "video edit", "long form", "thumbnail")) {
    const tools = recommendTools("youtube title thumbnail bitrate timecode", 3);
    const arts = recommendArticles("youtube growth retention thumbnail", 2);
    return { text: "For YouTube work, the strongest sequence is: thumbnail/title optimizer → B-roll shot list → retention pacing → chapters → loudness check. All of those tools are in the 100-tool hub.", actions: [...toolActions(tools), ...articleActions(arts)] };
  }
  if (has("reel", "shorts", "tiktok", "instagram video")) {
    const tools = recommendTools("reel hook captions safe zone teleprompter", 3);
    const arts = recommendArticles("instagram reels hooks captions retention", 2);
    return { text: "Reels that retain usually win in the first 2 seconds, use large captions, and end with a loop or reply prompt. Try the Hook & Retention Timer, the 9:16 Safe-Zone overlay, and the teleprompter for spoken hooks.", actions: [...toolActions(tools), ...articleActions(arts)] };
  }
  if (has("ai photo", "photo enhance", "image prompt", "ai image", "background remov", "upscale")) {
    const tools = recommendTools("image prompt enhance photo", 3);
    return { text: "For AI photo/image work, use the AI Image Prompt Enhancer to structure a prompt + negative prompt, the Safe-Zone/Compressor tools for delivery sizes, and the Duotone/Color Grade tools for a consistent look. Uploads stay on your device.", actions: toolActions(tools) };
  }
  if (has("ai video", "avatar", "sora", "text-to-video", "prompt")) {
    const tools = recommendTools("ai video prompt avatar voiceover", 3);
    const arts = recommendArticles("AI video avatars creative automation", 2);
    return { text: "For AI video, write the script first, then build the shot prompt (subject, camera, lighting, motion, ratio). The AI Video Scene Prompt Builder and Voiceover Pacer handle the planning; a human review keeps health/brand claims accurate and disclosed where needed.", actions: [...toolActions(tools), ...articleActions(arts)] };
  }
  if (has("doctor", "clinic", "hospital", "health", "medical")) {
    const tools = recommendTools("voiceover captions teleprompter chapter", 2);
    const arts = recommendArticles("doctor clinic health video hindi", 2);
    return { text: "Clinic content works best as short Hindi/English explainers with captions, B-roll and a medical disclaimer — never invented outcomes. I can open a matching guide or the voiceover pacing tool.", actions: [...toolActions(tools), ...articleActions(arts), handoffAction(false)] };
  }
  if (has("tool", "calculator", "free tool")) {
    const tools = recommendTools(q, 4);
    return { text: tools.length ? `Here are strong matches from the 100 free tools. Tap any to run it instantly — everything works locally in your browser.` : "The hub has 100 tools across Design, Video, Marketing/SEO, AI/Web and Agency calculators. Try searching “contrast”, “SRT”, “GST” or “QR” in the Tools section.", actions: toolActions(tools.length ? tools : recommendTools("creator", 4)) };
  }
  if (has("blog", "article", "guide", "read", "learn")) {
    const arts = recommendArticles(q, 3);
    return { text: arts.length ? "Here are matching guides from the 500-article hub:" : "The hub covers Reels, YouTube, branding, AI video, local marketing, design/print, SEO and freelancing. Tell me a topic — e.g. “clinic reels” — and I’ll open the closest guide.", actions: articleActions(arts) };
  }
  if (has("payment", "pay", "outside india", "international", "timezone", "time zone")) {
    return { text: "Natwar works fully remote worldwide. Briefs and drafts move over WhatsApp/email/Google Drive during 9:30 am–6:10 pm IST (UTC+5:30); calls are booked around your timezone. International payment options are confirmed with your quote.", actions: [handoffAction()] };
  }
  if (has("music", "copyright", "license", "format", "deliver", "source file")) {
    return { text: "Deliverables are matched to your channel/print needs: MP4 for YouTube/Reels (1080×1920, 4K/1080p), PNG/JPG, print-ready CMYK PDF, and editable AI/SVG sources for design. Edits use royalty-free or properly licensed music only.", actions: [handoffAction(false)] };
  }
  if (has("revision", "change", "redo")) {
    return { text: "Revision rounds are included on every project. The smoothest process is one consolidated feedback list per round (with timestamps for video), because the number of rounds is agreed before work begins.", actions: [handoffAction(false)] };
  }
  if (has("whatsapp", "call", "contact", "talk", "human", "natwar")) {
    return { text: "You can reach Natwar on WhatsApp at +91 92411 11191, by call, or by email at nsrrocks@gmail.com. Tap below and I’ll carry this conversation into the WhatsApp message so you don’t have to repeat yourself.", actions: [handoffAction()] };
  }
  if (has("service", "offer", "what do you do")) {
    return { text: `Core services:\n${servicesKnowledge()}\n\nTell me your project type and deadline, or tap Get a Quote and I’ll prepare the WhatsApp brief.`, actions: [{ label: "Open quote form", onClick: () => { closePanel(); document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }); } }, handoffAction(false)] };
  }
  const tools = recommendTools(raw, 3);
  const arts = recommendArticles(raw, 2);
  if (tools.length || arts.length) {
    return { text: "Here’s the closest match I found:", actions: [...toolActions(tools), ...articleActions(arts), handoffAction(false)] };
  }
  return { text: "I can help with services and turnaround, recommend/open any of the 100 free tools, find a guide in the 500-article hub, or prepare a WhatsApp brief. Try: “logo for my clinic”, “GST calculator”, or “reels turnaround”.", actions: [handoffAction(false)] };
}

async function remoteAnswer(raw) {
  const cfg = getConfig();
  const endpoint = cfg.endpoint || "https://openrouter.ai/api/v1/chat/completions";
  const model = cfg.model || "";
  if (!model) throw new Error("No remote model configured");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const headers = { "Content-Type": "application/json" };
    if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;
    const res = await fetch(endpoint, {
      method: "POST", headers, signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are the Creative World assistant for Natwar Rathore Creative World (Hisar, India → worldwide). Answer accurately about services, turnaround (Reels 24–48h, YouTube 2–4 days, Logo 3–5 days), revisions included, Hindi/English, WhatsApp +91 92411 11191. Keep answers concise. Never invent prices; offer a WhatsApp brief for exact quotes." },
          ...historyLog.slice(-8).map((h) => ({ role: h.role === "user" ? "user" : "assistant", content: h.text })),
          { role: "user", content: raw }
        ]
      })
    });
    if (!res.ok) throw new Error("Remote request failed (" + res.status + ")");
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty remote reply");
    return text;
  } finally { clearTimeout(timer); }
}

async function handleUser(raw) {
  const text = raw.trim(); if (!text) return;
  historyLog.push({ role: "user", text });
  addMessage("user", text);
  showTyping(true);
  const cfg = getConfig();
  const useRemote = Boolean(cfg.endpoint || cfg.model || cfg.apiKey);
  let answer = null;
  if (useRemote) {
    try { answer = { text: await remoteAnswer(text), actions: [handoffAction(false)] }; }
    catch { answer = null; }
  }
  if (!answer) {
    await new Promise((r) => setTimeout(r, 320));
    answer = offlineAnswer(text);
    if (useRemote) answer.text += "\n\n(Remote assistant was unavailable, so I answered from the built-in studio knowledge.)";
  }
  showTyping(false);
  historyLog.push({ role: "assistant", text: answer.text });
  addMessage("assistant", answer.text, answer.actions || []);
}

function renderChips() {
  if (!chipsEl) return;
  chipsEl.innerHTML = "";
  QUICK_CHIPS.forEach((chip) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = chip.label;
    b.addEventListener("click", () => handleUser(chip.prompt));
    chipsEl.appendChild(b);
  });
}

function openPanel() {
  if (!panel) return;
  panel.hidden = false; panel.classList.remove("is-minimized");
  dockBtn?.setAttribute("aria-expanded", "true");
  setTimeout(() => input?.focus({ preventScroll: true }), 60);
}
function closePanel() {
  if (!panel) return;
  panel.hidden = true;
  dockBtn?.setAttribute("aria-expanded", "false");
  dockBtn?.focus({ preventScroll: true });
}

function ensureSettingsUi() {
  if (!panel || $(".ai-settings", panel)) return;
  const header = $(".ai-header", panel);
  const gear = document.createElement("button");
  gear.type = "button"; gear.className = "ai-mini"; gear.setAttribute("aria-label", "AI endpoint settings"); gear.title = "Optional remote AI endpoint"; gear.textContent = "⚙";
  const box = document.createElement("div");
  box.className = "ai-settings"; box.hidden = true;
  const cfg = getConfig();
  box.innerHTML = `<label>Endpoint<input data-ai-endpoint type="text" placeholder="https://openrouter.ai/api/v1/chat/completions" value="${esc(cfg.endpoint || "")}"></label>
    <label>Model<input data-ai-model type="text" placeholder="e.g. openai/gpt-4o-mini" value="${esc(cfg.model || "")}"></label>
    <label>API key (optional, stored only in this browser)<input data-ai-key type="password" placeholder="sk-…" value="${esc(cfg.apiKey || "")}"></label>
    <div class="ai-settings-actions"><button type="button" class="btn btn--primary btn--small" data-ai-save>Save</button><button type="button" class="btn btn--tonal btn--small" data-ai-clear>Use offline only</button></div>
    <p>Leave blank to stay fully offline. The key never leaves this device except to call your chosen endpoint.</p>`;
  gear.addEventListener("click", () => { box.hidden = !box.hidden; });
  $("[data-ai-save]", box).addEventListener("click", () => {
    setConfig({ endpoint: $("[data-ai-endpoint]", box).value.trim(), model: $("[data-ai-model]", box).value.trim(), apiKey: $("[data-ai-key]", box).value.trim() });
    box.hidden = true;
    addMessage("assistant", "Settings saved. I’ll try your configured endpoint first and fall back to built-in answers if it is unavailable.");
  });
  $("[data-ai-clear]", box).addEventListener("click", () => { setConfig({}); box.hidden = true; addMessage("assistant", "Offline mode enabled. I’ll answer from the built-in studio knowledge."); });
  header?.insertBefore(gear, header.firstChild);
  panel.insertBefore(box, panel.firstChild.nextSibling);
}

function ensureHandoffBar() {
  if (!panel || $(".ai-handoff", panel)) return;
  const bar = document.createElement("div"); bar.className = "ai-handoff";
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn btn--outline btn--wide btn--small"; btn.textContent = "Continue this conversation on WhatsApp";
  btn.addEventListener("click", () => window.open("https://wa.me/919241111191?text=" + encodeURIComponent(whatsappSummary()), "_blank", "noopener"));
  bar.appendChild(btn);
  const disclaimer = $(".ai-disclaimer", panel);
  if (disclaimer) panel.insertBefore(bar, disclaimer); else panel.appendChild(bar);
}

function initAssistant() {
  if (!panel || panel.dataset.ready) return;
  panel.dataset.ready = "1";
  renderChips(); ensureSettingsUi(); ensureHandoffBar();
  dockBtn?.addEventListener("click", () => { panel.hidden ? openPanel() : closePanel(); });
  closeBtn?.addEventListener("click", closePanel);
  miniBtn?.addEventListener("click", () => panel.classList.toggle("is-minimized"));
  form?.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value; input.value = ""; handleUser(v); });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) closePanel(); });
}

window.CWAIAssistant = { open: openPanel, close: closePanel, ask: handleUser, recommendTools, recommendArticles };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAssistant, { once: true }); else initAssistant();
