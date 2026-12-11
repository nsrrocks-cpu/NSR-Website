(() => {
  "use strict";

  // Dynamic admin: login + content save via Cloudflare Pages Functions (/api/*).
  // Fallback: local draft/export still works even if server storage is unavailable.
  const SESSION_KEY = "nr_admin_session";
  const TOKEN_KEY = "nr_admin_token";
  const DRAFT_KEY = "nr_admin_draft_v1";
  const CONTENT_URL = "/api/content";
  const LOGIN_URL = "/api/admin-login";

  const $ = (s) => document.querySelector(s);
  const loginView = $("#login-view");
  const dashView = $("#dashboard-view");
  const loginForm = $("#login-form");
  const loginError = $("#login-error");
  const statusEl = $("#save-status");

  const defaults = {
    hero: {
      badge: "Independent creative studio",
      headline: "Visual Identities, Viral Reels, High-Speed Sites and Meta Ad Creatives that stop the scroll & convert.",
      sub: "Ten years shaping brand identities, high-retention Reels, commercial ad films, YouTube storytelling, and AI visual worlds—built in India for ambitious brands worldwide.",
      cta: "Start a Project on WhatsApp",
      waNumber: "919241111191"
    },
    stats: [
      { value: "10+", label: "Years of craft" },
      { value: "100+", label: "Projects delivered" },
      { value: "11+", label: "Industries served" },
      { value: "24-48h", label: "Reels turnaround" }
    ],
    services: ["Brand Strategy", "Ad Films", "AI Production", "Reels & Stories"],
    announce: { text: "Limited slots this week — get a free 10-min quote", link: "/#configure" },
    contact: { email: "nsrrocks@gmail.com", location: "Hisar, India · Serving worldwide" },
    proof: "Trusted by founders, clinics, fintech & D2C brands across India & globally.",
    draft: ""
  };

  function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function setStatus(msg) { statusEl.textContent = msg; }
  function getToken() { return sessionStorage.getItem(TOKEN_KEY) || ""; }

  function getData() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return deepClone(defaults);
  }

  function fillForm(data) {
    $("#hero-badge").value = data.hero?.badge || "";
    $("#hero-headline").value = data.hero?.headline || "";
    $("#hero-sub").value = data.hero?.sub || "";
    $("#hero-cta").value = data.hero?.cta || "";
    $("#wa-number").value = data.hero?.waNumber || "";
    const stats = data.stats || defaults.stats;
    [1,2,3,4].forEach((n, i) => {
      $("#stat"+n+"v").value = stats[i]?.value || "";
      $("#stat"+n+"l").value = stats[i]?.label || "";
    });
    const svc = data.services || defaults.services;
    $("#svc1").value = svc[0] || "";
    $("#svc2").value = svc[1] || "";
    $("#svc3").value = svc[2] || "";
    $("#svc4").value = svc[3] || "";
    $("#announce").value = data.announce?.text || "";
    $("#announce-link").value = data.announce?.link || "";
    $("#email").value = data.contact?.email || "";
    $("#location").value = data.contact?.location || "";
    $("#proof").value = data.proof || "";
    $("#draft").value = data.draft || "";
  }

  function readForm() {
    return {
      hero: {
        badge: $("#hero-badge").value.trim(),
        headline: $("#hero-headline").value.trim(),
        sub: $("#hero-sub").value.trim(),
        cta: $("#hero-cta").value.trim(),
        waNumber: $("#wa-number").value.trim()
      },
      stats: [1,2,3,4].map((n) => ({ value: $("#stat"+n+"v").value.trim(), label: $("#stat"+n+"l").value.trim() })),
      services: [$("#svc1").value.trim(), $("#svc2").value.trim(), $("#svc3").value.trim(), $("#svc4").value.trim()].filter(Boolean),
      announce: { text: $("#announce").value.trim(), link: $("#announce-link").value.trim() },
      contact: { email: $("#email").value.trim(), location: $("#location").value.trim() },
      proof: $("#proof").value.trim(),
      draft: $("#draft").value
    };
  }

  async function loadLive() {
    const res = await fetch(CONTENT_URL, { cache: "no-store" });
    const data = await res.json();
    if (data && data.content) return data;
    throw new Error("No content");
  }

  function showDashboard() {
    loginView.hidden = true;
    dashView.hidden = false;
    fillForm(getData());
  }
  function showLogin() {
    dashView.hidden = true;
    loginView.hidden = false;
  }
  function isAuthed() { return sessionStorage.getItem(SESSION_KEY) === "1" && !!getToken(); }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    loginError.textContent = "";
    const id = $("#login-id").value.trim();
    const password = $("#login-password").value;
    try {
      const res = await fetch(LOGIN_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, password })
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.token) throw new Error(data.error || "Login failed");
      sessionStorage.setItem(SESSION_KEY, "1");
      sessionStorage.setItem(TOKEN_KEY, data.token);
      showDashboard();
      setStatus("Signed in. Loading live content...");
      try {
        const live = await loadLive();
        localStorage.setItem(DRAFT_KEY, JSON.stringify(live.content));
        fillForm(live.content);
        setStatus("Loaded live content (" + (live.source || "server") + ").");
      } catch (_) {
        setStatus("Signed in. Using local draft/defaults (live content not available yet).");
      }
    } catch (err) {
      loginError.textContent = err.message || "Login failed.";
    }
  });

  $("#btn-logout").addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin();
  });

  $("#btn-save-local").addEventListener("click", async () => {
    const data = readForm();
    localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    setStatus("Saving to server...");
    try {
      const res = await fetch(CONTENT_URL, {
        method: "PUT",
        headers: { "content-type": "application/json", "authorization": "Bearer " + getToken() },
        body: JSON.stringify({ content: data })
      });
      const out = await res.json();
      if (!res.ok || !out.ok) throw new Error(out.error || "Save failed");
      setStatus("Saved live to server at " + new Date().toLocaleString() + ".");
    } catch (err) {
      setStatus("Saved locally. Server save failed: " + (err.message || "unknown") + ". Use Export JSON as backup.");
    }
  });

  $("#btn-export").addEventListener("click", () => {
    const data = readForm();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "site-content.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStatus("Exported site-content.json.");
  });

  $("#btn-copy").addEventListener("click", async () => {
    const data = readForm();
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setStatus("JSON copied to clipboard.");
    } catch (_) {
      setStatus("Could not copy automatically. Use Export JSON.");
    }
  });

  $("#btn-load-live").addEventListener("click", async () => {
    try {
      const live = await loadLive();
      localStorage.setItem(DRAFT_KEY, JSON.stringify(live.content));
      fillForm(live.content);
      setStatus("Loaded live content (" + (live.source || "server") + ").");
    } catch (err) {
      fillForm(defaults);
      setStatus("Could not load live content. Loaded defaults.");
    }
  });

  $("#btn-reset").addEventListener("click", () => {
    localStorage.removeItem(DRAFT_KEY);
    fillForm(deepClone(defaults));
    setStatus("Draft reset to defaults (local draft cleared).");
  });

  $("#import-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
      fillForm(data);
      setStatus("Imported JSON draft from " + file.name + ".");
    } catch (err) {
      setStatus("Import failed: invalid JSON file.");
    }
    e.target.value = "";
  });

  if (isAuthed()) { showDashboard(); loadLive().then((live)=>{ fillForm(live.content); setStatus("Loaded live content ("+(live.source||"server")+")."); }).catch(()=>{}); }
  else showLogin();
})();
