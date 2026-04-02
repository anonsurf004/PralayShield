// ============================================================
// PralayShield — Emergency Broadcast Center
// Sends disaster warnings via SMS, Telegram, Email, WhatsApp,
// and Browser Push Notifications — all from the browser.
// ============================================================

const Broadcast = (() => {

  // ── Broadcast history log ─────────────────────────────────
  const history = [];

  // ── Indian districts grouped by state ────────────────────
  const DISTRICTS = {
    "Assam":          ["Guwahati", "Dibrugarh", "Silchar", "Jorhat", "Lakhimpur", "Nagaon"],
    "Odisha":         ["Puri", "Bhubaneswar", "Cuttack", "Berhampur", "Balasore", "Kendrapara"],
    "Bihar":          ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Darbhanga", "Vaishali"],
    "West Bengal":    ["Kolkata", "Howrah", "Siliguri", "Bardhaman", "Jalpaiguri", "Cooch Behar"],
    "Maharashtra":    ["Mumbai", "Pune", "Nashik", "Ratnagiri", "Raigad", "Thane"],
    "Uttarakhand":    ["Dehradun", "Haridwar", "Pithoragarh", "Chamoli", "Rudraprayag"],
    "Gujarat":        ["Ahmedabad", "Surat", "Vadodara", "Bhuj", "Anand", "Gandhinagar"],
    "Himachal Pradesh": ["Shimla", "Manali", "Dharamshala", "Kullu", "Mandi", "Chamba"],
    "Tamil Nadu":     ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem"],
    "Kerala":         ["Thiruvananthapuram", "Kochi", "Kozhikode", "Thrissur", "Alappuzha"],
    "Rajasthan":      ["Jaipur", "Jodhpur", "Udaipur", "Barmer", "Jaisalmer", "Ajmer"],
    "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Kurnool"],
  };

  // ── Message templates ─────────────────────────────────────
  const TEMPLATES = {
    flood: {
      icon: "🌊", label: "Flood Warning",
      severity: "RED ALERT",
      body: `🚨 RED ALERT — FLOOD WARNING 🚨\n\nIMPORTANT: Flood warning issued for [DISTRICT].\n\n⚠️ Immediate Actions:\n• Evacuate to high ground NOW\n• Avoid all flooded roads/paths\n• Turn off electricity at main switch\n• Take emergency kit (water, food, medicines)\n• Contact rescue: NDRF 011-24363260\n\n📞 Emergency: 112 | NDMA: 1078\n- PralayShield Disaster Command`,
    },
    cyclone: {
      icon: "🌀", label: "Cyclone Alert",
      severity: "RED ALERT",
      body: `🌀 CYCLONE ALERT — [DISTRICT]\n\nA severe cyclone is approaching your area within [TIME] hours.\n\n⚠️ Take action NOW:\n• Move to nearest cyclone shelter\n• Stock 3-day supplies (food, water, medicines)\n• Board windows, secure loose items\n• Stay away from coast and rivers\n• Follow IMD colour-coded warnings\n\n🔴 Red = Take action now\n📞 Emergency: 112 | Coast Guard: 1554\n- PralayShield Disaster Command`,
    },
    earthquake: {
      icon: "🪨", label: "Seismic Alert",
      severity: "ORANGE ALERT",
      body: `🪨 SEISMIC ALERT — [DISTRICT]\n\nEarthquake activity detected in your region. Magnitude: [MAG] Richter.\n\n⚠️ Safety steps:\n• DROP, COVER, HOLD ON\n• Stay away from buildings & walls\n• Aftershocks may occur — stay alert\n• Do NOT enter damaged structures\n• Check for gas leaks\n\n📞 NDMA: 1078 | Emergency: 112\n- PralayShield Disaster Command`,
    },
    fire: {
      icon: "🔥", label: "Fire Alert",
      severity: "ORANGE ALERT",
      body: `🔥 FIRE ALERT — [DISTRICT]\n\nA major fire has been reported near your area.\n\n⚠️ Immediate safety:\n• Maintain 500m distance from fire zone\n• Wet cloth over nose/mouth if smoky\n• Follow firefighter & police instructions\n• Do NOT use elevators in buildings\n• Move upwind of fire direction\n\n📞 Fire: 101 | Emergency: 112\n- PralayShield Disaster Command`,
    },
    heatwave: {
      icon: "☀️", label: "Heatwave Advisory",
      severity: "YELLOW ALERT",
      body: `☀️ HEATWAVE ADVISORY — [DISTRICT]\n\nExtreme heat warning issued. Temperature expected: [TEMP]°C.\n\n⚠️ Health precautions:\n• Stay indoors 12pm–4pm\n• Drink water every 15–20 minutes\n• Wear loose, light-coloured clothing\n• Never leave children/elderly in parked vehicles\n• Watch for heat stroke symptoms\n\nHeat Stroke Helpline: 104\n- PralayShield Disaster Command`,
    },
    custom: {
      icon: "📣", label: "Custom Alert",
      severity: "ALERT",
      body: "",
    },
  };

  // ══════════════════════════════════════════════════════════
  //  CHANNEL SENDERS
  // ══════════════════════════════════════════════════════════

  // ── 1. Browser Push Notification ─────────────────────────
  async function sendBrowserNotification(title, body) {
    if (!("Notification" in window)) {
      return { ok: false, error: "Browser does not support notifications" };
    }

    let permission = Notification.permission;
    if (permission === "default") {
      permission = await Notification.requestPermission();
    }
    if (permission !== "granted") {
      return { ok: false, error: "Notification permission denied. Click 'Allow' when browser asks." };
    }

    new Notification(`🚨 PralayShield: ${title}`, {
      body: body.replace(/[\*🚨🌊🌀🪨🔥☀️📞⚠️]/g, "").substring(0, 200),
      icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🛡️</text></svg>",
      badge: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🚨</text></svg>",
      tag: "pralayshield-alert",
      requireInteraction: true,
      silent: false,
    });

    return { ok: true, channel: "browser" };
  }

  // ── 2. Telegram Bot ───────────────────────────────────────
  async function sendTelegram(message) {
    const token = CONFIG.TELEGRAM_BOT_TOKEN;
    const chatId = CONFIG.TELEGRAM_CHAT_ID;

    if (!token || token === "YOUR_TELEGRAM_BOT_TOKEN") {
      return { ok: false, error: "Telegram not configured. Add bot token to config.js" };
    }

    try {
      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.description);
      return { ok: true, channel: "telegram", messageId: data.result?.message_id };
    } catch (e) {
      return { ok: false, channel: "telegram", error: e.message };
    }
  }

  // ── 3. Fast2SMS (India SMS) ───────────────────────────────
  async function sendFast2SMS(phone, message) {
    const apiKey = CONFIG.FAST2SMS_API_KEY;
    if (!apiKey || apiKey === "YOUR_FAST2SMS_API_KEY") {
      return { ok: false, error: "Fast2SMS not configured. Add API key to config.js" };
    }

    // Remove country code prefix if present
    const cleanPhone = phone.replace(/^(\+91|91)/, "").replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      return { ok: false, error: "Invalid Indian mobile number (need 10 digits)" };
    }

    try {
      // Fast2SMS Quick SMS API
      const res = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          "authorization": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "q",
          message: message.substring(0, 500),
          language: "english",
          flash: 0,
          numbers: cleanPhone,
        }),
      });
      const data = await res.json();
      if (!data.return) throw new Error(data.message || "SMS failed");
      return { ok: true, channel: "sms", requestId: data.request_id };
    } catch (e) {
      return { ok: false, channel: "sms", error: e.message };
    }
  }

  // ── 4. WhatsApp via CallMeBot ─────────────────────────────
  async function sendWhatsApp(message) {
    const phone = CONFIG.CALLMEBOT_PHONE;
    const apiKey = CONFIG.CALLMEBOT_API_KEY;

    if (!phone || phone === "YOUR_WHATSAPP_PHONE") {
      return { ok: false, error: "WhatsApp not configured. Add CallMeBot credentials to config.js" };
    }

    try {
      const encoded = encodeURIComponent(message.substring(0, 500));
      const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encoded}&apikey=${apiKey}`;
      const res = await fetch(url);
      const text = await res.text();
      if (text.includes("Message queued") || res.ok) {
        return { ok: true, channel: "whatsapp" };
      }
      throw new Error(text.substring(0, 100));
    } catch (e) {
      return { ok: false, channel: "whatsapp", error: e.message };
    }
  }

  // ── 5. EmailJS ────────────────────────────────────────────
  async function sendEmail(toEmail, subject, message) {
    const serviceId = CONFIG.EMAILJS_SERVICE_ID;
    const templateId = CONFIG.EMAILJS_TEMPLATE_ID;
    const publicKey = CONFIG.EMAILJS_PUBLIC_KEY;

    if (!serviceId || serviceId === "YOUR_EMAILJS_SERVICE_ID") {
      return { ok: false, error: "EmailJS not configured. Add keys to config.js" };
    }

    try {
      // Load EmailJS SDK dynamically
      if (!window.emailjs) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script");
          s.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js";
          s.onload = resolve;
          s.onerror = reject;
          document.head.appendChild(s);
        });
        window.emailjs.init(publicKey);
      }

      const result = await window.emailjs.send(serviceId, templateId, {
        to_email: toEmail,
        subject: subject,
        message: message,
        from_name: "PralayShield Emergency Command",
        reply_to: "no-reply@pralayshield.in",
      });

      return { ok: true, channel: "email", status: result.status };
    } catch (e) {
      return { ok: false, channel: "email", error: e.message || e.text };
    }
  }

  // ══════════════════════════════════════════════════════════
  //  BROADCAST ORCHESTRATOR — sends on all enabled channels
  // ══════════════════════════════════════════════════════════

  async function broadcastAll(opts) {
    const {
      templateKey, customMessage, districts, smsNumbers,
      emailAddresses, channels,
    } = opts;

    const tmpl = TEMPLATES[templateKey];
    let message = (customMessage || tmpl.body)
      .replace("[DISTRICT]", districts.join(", ") || "Your Region")
      .replace("[TIME]", "12")
      .replace("[MAG]", "4.5")
      .replace("[TEMP]", "48");

    const subject = `🚨 PralayShield ${tmpl.severity} — ${districts[0] || "India"}`;
    const results = [];

    // Progressive dispatch on all enabled channels
    if (channels.browser) {
      const r = await sendBrowserNotification(tmpl.label, message);
      results.push(r);
    }

    if (channels.telegram) {
      // Format nicely for Telegram HTML
      const telegramMsg = `<b>🚨 PRALAYSHIELD ALERT</b>\n<b>${subject}</b>\n\n${message.replace(/\*/g, "").replace(/&/g, "&amp;")}`;
      const r = await sendTelegram(telegramMsg);
      results.push(r);
    }

    if (channels.sms && smsNumbers.length > 0) {
      for (const num of smsNumbers.splice(0, 10)) { // max 10 per broadcast
        const r = await sendFast2SMS(num, message);
        results.push({ ...r, phone: num });
      }
    }

    if (channels.whatsapp) {
      const r = await sendWhatsApp(message);
      results.push(r);
    }

    if (channels.email && emailAddresses.length > 0) {
      for (const email of emailAddresses.splice(0, 20)) {
        const r = await sendEmail(email, subject, message);
        results.push({ ...r, email });
      }
    }

    // Log to history
    const entry = {
      id: Date.now(),
      timestamp: new Date().toLocaleTimeString("en-IN"),
      template: tmpl.label,
      severity: tmpl.severity,
      districts: districts.join(", "),
      channels: Object.keys(channels).filter(k => channels[k]).join(", "),
      results,
      success: results.filter(r => r.ok).length,
      failed: results.filter(r => !r.ok).length,
    };
    history.unshift(entry);
    renderHistory();

    return entry;
  }

  // ══════════════════════════════════════════════════════════
  //  UI BUILDERS
  // ══════════════════════════════════════════════════════════

  function buildDistrictCheckboxes() {
    const container = document.getElementById("bc-districts");
    if (!container) return;

    let html = "";
    Object.entries(DISTRICTS).forEach(([state, districts]) => {
      html += `
        <div style="margin-bottom:0.75rem;">
          <div style="font-size:0.72rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.05em; margin-bottom:0.35rem; display:flex; gap:0.5rem; align-items:center;">
            <label style="display:flex; align-items:center; gap:0.3rem; cursor:pointer;">
              <input type="checkbox" class="state-checkbox" data-state="${state}" onchange="Broadcast.toggleState('${state}', this.checked)" style="accent-color:#2563eb;">
              ${state}
            </label>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:0.35rem; padding-left:0.75rem;">
            ${districts.map(d => `
              <label style="display:flex; align-items:center; gap:0.25rem; cursor:pointer; background:var(--bg-secondary); border:1px solid var(--border); border-radius:6px; padding:0.2rem 0.5rem; font-size:0.72rem; transition:0.2s;">
                <input type="checkbox" class="district-checkbox" data-district="${d}" data-state="${state}" style="accent-color:#2563eb;">
                ${d}
              </label>
            `).join("")}
          </div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  function buildTemplateCards() {
    const container = document.getElementById("bc-templates");
    if (!container) return;

    container.innerHTML = Object.entries(TEMPLATES).map(([key, tmpl]) => `
      <label style="cursor:pointer;">
        <input type="radio" name="bc-template" value="${key}" ${key === "flood" ? "checked" : ""}
          style="display:none;" onchange="Broadcast.selectTemplate('${key}')">
        <div class="bc-tmpl-card ${key === "flood" ? "selected" : ""}" id="bc-tmpl-${key}" style="
          border:2px solid var(--border); border-radius:10px; padding:0.6rem 0.8rem;
          cursor:pointer; transition:0.2s; background:var(--bg-secondary);
          display:flex; flex-direction:column; align-items:center; gap:0.25rem; min-width:80px;
        ">
          <div style="font-size:1.5rem;">${tmpl.icon}</div>
          <div style="font-size:0.68rem; font-weight:700; text-align:center; line-height:1.3;">${tmpl.label}</div>
        </div>
      </label>
    `).join("");
  }

  function selectTemplate(key) {
    const tmpl = TEMPLATES[key];
    // Visual update
    document.querySelectorAll(".bc-tmpl-card").forEach(el => {
      el.style.borderColor = "var(--border)";
      el.style.background = "var(--bg-secondary)";
    });
    const card = document.getElementById(`bc-tmpl-${key}`);
    if (card) {
      card.style.borderColor = "#2563eb";
      card.style.background = "rgba(37,99,235,0.07)";
    }

    // Fill textarea
    const ta = document.getElementById("bc-message");
    if (ta && tmpl.body) ta.value = tmpl.body;

    // Update severity badge
    const badge = document.getElementById("bc-severity");
    if (badge) {
      badge.textContent = tmpl.severity;
      const colorMap = { "RED ALERT": "#ef4444", "ORANGE ALERT": "#f97316", "YELLOW ALERT": "#f59e0b", "ALERT": "#6366f1" };
      badge.style.background = (colorMap[tmpl.severity] || "#6366f1") + "20";
      badge.style.color = colorMap[tmpl.severity] || "#6366f1";
      badge.style.border = `1px solid ${(colorMap[tmpl.severity] || "#6366f1")}40`;
    }
    updatePreview();
  }

  function toggleState(state, checked) {
    document.querySelectorAll(`.district-checkbox[data-state="${state}"]`).forEach(cb => {
      cb.checked = checked;
    });
    updatePreview();
  }

  function getSelectedDistricts() {
    return Array.from(document.querySelectorAll(".district-checkbox:checked")).map(cb => cb.dataset.district);
  }

  function updatePreview() {
    const districts = getSelectedDistricts();
    const preview = document.getElementById("bc-preview-text");
    const countEl = document.getElementById("bc-district-count");
    const ta = document.getElementById("bc-message");

    if (countEl) countEl.textContent = districts.length;
    if (preview && ta) {
      const msg = ta.value
        .replace("[DISTRICT]", districts.join(", ") || "Your Region")
        .replace("[TIME]", "12")
        .replace("[MAG]", "4.5")
        .replace("[TEMP]", "48");
      preview.textContent = msg;
    }
  }

  function renderHistory() {
    const container = document.getElementById("bc-history");
    if (!container) return;

    if (history.length === 0) {
      container.innerHTML = `<div style="text-align:center; color:var(--text-muted); font-size:0.8rem; padding:2rem;">No broadcasts sent yet</div>`;
      return;
    }

    container.innerHTML = history.map(entry => `
      <div style="padding:0.85rem; border-radius:10px; background:var(--bg-secondary); border:1px solid var(--border); margin-bottom:0.75rem;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:0.4rem;">
          <div style="font-weight:700; font-size:0.82rem;">${entry.template}</div>
          <div style="font-size:0.68rem; color:var(--text-muted);">${entry.timestamp}</div>
        </div>
        <div style="font-size:0.75rem; color:var(--text-secondary); margin-bottom:0.4rem;">📍 ${entry.districts}</div>
        <div style="font-size:0.72rem; color:var(--text-muted); margin-bottom:0.4rem;">📡 ${entry.channels}</div>
        <div style="display:flex; gap:0.5rem;">
          <span style="font-size:0.68rem; padding:0.15rem 0.5rem; border-radius:99px; background:#10b98120; color:#10b981; font-weight:700;">✓ ${entry.success} sent</span>
          ${entry.failed > 0 ? `<span style="font-size:0.68rem; padding:0.15rem 0.5rem; border-radius:99px; background:#ef444420; color:#ef4444; font-weight:700;">✗ ${entry.failed} failed</span>` : ""}
        </div>
      </div>
    `).join("");
  }

  // ── Main send handler (called by Send button) ─────────────
  async function handleSend() {
    const districts = getSelectedDistricts();
    const message = document.getElementById("bc-message")?.value?.trim();
    const templateKey = document.querySelector('input[name="bc-template"]:checked')?.value || "custom";

    if (districts.length === 0) {
      Alerts.showToast("critical", "No Districts Selected", "Please select at least one target district");
      return;
    }
    if (!message) {
      Alerts.showToast("critical", "Empty Message", "Please write or select a message template");
      return;
    }

    // Get channels
    const channels = {
      browser: document.getElementById("ch-browser")?.checked,
      telegram: document.getElementById("ch-telegram")?.checked,
      sms: document.getElementById("ch-sms")?.checked,
      whatsapp: document.getElementById("ch-whatsapp")?.checked,
      email: document.getElementById("ch-email")?.checked,
    };

    if (!Object.values(channels).some(Boolean)) {
      Alerts.showToast("critical", "No Channels Selected", "Please select at least one broadcast channel");
      return;
    }

    // Get phone numbers and emails
    const smsRaw = document.getElementById("bc-phones")?.value || "";
    const emailRaw = document.getElementById("bc-emails")?.value || "";
    const smsNumbers = smsRaw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
    const emailAddresses = emailRaw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);

    // Show sending state
    const sendBtn = document.getElementById("bc-send-btn");
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = "⏳ Broadcasting...";
    }

    Alerts.showToast("medium", "📡 Broadcasting...", `Sending to ${districts.length} district(s) via ${Object.keys(channels).filter(k => channels[k]).join(", ")}`);

    try {
      const result = await broadcastAll({
        templateKey, customMessage: message, districts, smsNumbers, emailAddresses, channels,
      });

      const msg = `✅ Sent via ${result.success} channel(s)${result.failed > 0 ? ` • ${result.failed} failed` : ""}`;
      Alerts.showToast(result.failed > 0 ? "medium" : "success", "🚨 Broadcast Complete", msg);

      // Show result breakdown
      renderResultBreakdown(result);
    } catch (e) {
      Alerts.showToast("critical", "Broadcast Failed", e.message);
    }

    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = "🚨 SEND EMERGENCY BROADCAST";
    }
  }

  function renderResultBreakdown(result) {
    const container = document.getElementById("bc-result");
    if (!container) return;
    container.style.display = "block";
    container.innerHTML = `
      <div style="font-weight:700; font-size:0.85rem; margin-bottom:0.6rem; color:${result.failed === 0 ? "#10b981" : "#f59e0b"};">
        ${result.failed === 0 ? "✅ All broadcasts delivered!" : `⚠️ ${result.success} delivered, ${result.failed} failed`}
      </div>
      ${result.results.map(r => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:0.35rem 0; border-bottom:1px solid var(--border); font-size:0.75rem;">
          <span style="color:var(--text-secondary);">${r.channel ? r.channel.toUpperCase() : "SYSTEM"}${r.phone ? ` → ${r.phone}` : ""}${r.email ? ` → ${r.email}` : ""}</span>
          <span style="font-weight:700; color:${r.ok ? "#10b981" : "#ef4444"};">${r.ok ? "✓ Sent" : "✗ " + (r.error || "Failed")}</span>
        </div>
      `).join("")}
    `;
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    if (document.getElementById("bc-templates")) {
      buildTemplateCards();
      buildDistrictCheckboxes();
      renderHistory();
      selectTemplate("flood");

      // Live preview update
      document.getElementById("bc-message")?.addEventListener("input", updatePreview);

      // District checkbox changes
      document.addEventListener("change", e => {
        if (e.target.classList.contains("district-checkbox")) updatePreview();
      });
    }
  }

  return {
    init,
    handleSend,
    selectTemplate,
    toggleState,
    getSelectedDistricts,
    updatePreview,
    renderHistory,
  };
})();
