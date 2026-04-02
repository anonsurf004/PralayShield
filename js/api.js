// ============================================================
// PralayShield — API Handler
// Manages all external API calls: OpenWeatherMap, OpenAI
// ============================================================

const API = (() => {
  // ── Fetch Weather for a City ──────────────────────────────
  async function fetchWeather(lat, lon) {
    if (!CONFIG.OPENWEATHER_API_KEY || CONFIG.OPENWEATHER_API_KEY === "YOUR_OPENWEATHER_API_KEY") {
      return getMockWeather();
    }
    try {
      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${CONFIG.OPENWEATHER_API_KEY}&units=metric`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return {
        temp: Math.round(data.main.temp),
        feelsLike: Math.round(data.main.feels_like),
        humidity: data.main.humidity,
        windSpeed: Math.round(data.wind.speed * 3.6), // m/s to km/h
        description: data.weather[0].description,
        icon: data.weather[0].main,
        pressure: data.main.pressure,
        visibility: Math.round((data.visibility || 10000) / 1000),
      };
    } catch (e) {
      console.warn("Weather API error, using mock:", e.message);
      return getMockWeather();
    }
  }

  // ── Fetch All City Weather ────────────────────────────────
  async function fetchAllCitiesWeather() {
    const results = [];
    for (const city of CONFIG.WEATHER_CITIES) {
      const data = await fetchWeather(city.lat, city.lon);
      results.push({ ...city, ...data });
    }
    return results;
  }

  // ── OpenAI Chat Completion (chatbot) ──────────────────────────────────
  async function fetchAIResponse(userMessage, history = []) {
    if (!CONFIG.OPENAI_API_KEY || CONFIG.OPENAI_API_KEY === "YOUR_OPENAI_API_KEY") {
      return getMockAIResponse(userMessage);
    }
    try {
      const systemPrompt = `You are PRALAY-AI, an intelligent disaster management assistant for India. You provide:
- Emergency response guidance and evacuation routes
- Real-time disaster risk assessments
- Safety protocols and first-aid advice
- Resource allocation recommendations for NDRF, SDRF teams
- Weather and seismic activity analysis
- Alert severity classifications
Keep responses concise, actionable and in the context of Indian geography and disaster management agencies (NDMA, NDRF, IMD).`;

      const messages = [
        { role: "system", content: systemPrompt },
        ...history.slice(-6),
        { role: "user", content: userMessage }
      ];

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${CONFIG.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: CONFIG.OPENAI_MODEL,
          messages,
          max_tokens: 500,
          temperature: 0.7
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return data.choices[0].message.content;
    } catch (e) {
      console.warn("OpenAI API error, using mock:", e.message);
      return getMockAIResponse(userMessage);
    }
  }

  // ── OpenAI Analysis (for full disaster reports — 2000 tokens) ───
  async function fetchAIAnalysis(prompt) {
    if (!CONFIG.OPENAI_API_KEY || CONFIG.OPENAI_API_KEY === "YOUR_OPENAI_API_KEY") {
      console.warn("OpenAI key not set — skipping AI analysis");
      return null;
    }
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${CONFIG.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model:       CONFIG.OPENAI_MODEL,
          messages:    [{ role: "user", content: prompt }],
          max_tokens:  2000,
          temperature: 0.3,  // more factual/deterministic for analysis
        })
      });
      if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
      const data = await res.json();
      return data.choices[0].message.content;
    } catch (e) {
      console.warn("OpenAI analysis error:", e.message);
      return null;
    }
  }

  // ── EmailJS Loader (lazy — only loads SDK when needed) ───────
  let emailjsLoaded = false;
  async function loadEmailJS() {
    if (emailjsLoaded || window.emailjs) { emailjsLoaded = true; return; }
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js";
      s.onload = () => {
        window.emailjs.init(CONFIG.EMAILJS_PUBLIC_KEY);
        emailjsLoaded = true;
        resolve();
      };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  // ── Send Alert Email via EmailJS ────────────────────────────────
  // Called for Critical/High alerts, broadcasts, and AI analysis reports.
  // Supports _customMessage and _customSubject for rich analysis emails.
  async function sendAlertEmail(alert) {
    const serviceId  = CONFIG.EMAILJS_SERVICE_ID;
    const templateId = CONFIG.EMAILJS_TEMPLATE_ID;
    const adminEmail = CONFIG.ADMIN_EMAIL || "";

    if (!serviceId || serviceId === "YOUR_EMAILJS_SERVICE_ID") return null;
    if (!adminEmail) return null;

    try {
      await loadEmailJS();

      const now      = new Date();
      const timeStr  = now.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
      const sevEmoji = { critical: "🔴", high: "🟠", medium: "🟡", low: "🟢", analysis: "🤖" }[alert.type] || "⚠️";

      // Use custom content from Analysis module if provided
      const subject = alert._customSubject ||
        `${sevEmoji} [${(alert.type || 'ALERT').toUpperCase()}] ${alert.title || 'PralayShield Alert'} — ${timeStr}`;

      const message = alert._customMessage || `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PRALAYSHIELD — DISASTER ALERT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${sevEmoji} SEVERITY : ${(alert.type || '').toUpperCase()}
ALERT     : ${alert.title || 'Disaster Alert'}
LOCATION  : ${alert.location || 'India'}
TIME      : ${timeStr} IST
CATEGORY  : ${alert.tag || 'General'}
SOURCE    : ${alert.source || 'PralayShield Sensors'}

DETAILS:
${alert.desc || ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
EMERGENCY CONTACTS:
  National Emergency : 112
  NDMA Helpline      : 1078
  Fire               : 101  |  Ambulance: 108
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Auto-forwarded by PralayShield Disaster Intelligence
`.trim();

      const result = await window.emailjs.send(serviceId, templateId, {
        to_email:  adminEmail,
        from_name: 'PralayShield Disaster Intelligence',
        subject,
        message,
        location:  alert.location || 'India',
        severity:  (alert.type || '').toUpperCase(),
        alert_tag: alert.tag || 'General',
      });

      console.log(`✉️ Email sent → ${adminEmail}: "${subject.substring(0, 60)}…"`);
      return { ok: true, status: result.status };
    } catch (e) {
      console.warn('EmailJS send error:', e?.text || e?.message || e);
      return { ok: false, error: e?.text || e?.message };
    }
  }

  // ── Mock Weather Data ─────────────────────────────────────
  function getMockWeather() {
    const conditions = [
      { description: "partly cloudy", icon: "Clouds" },
      { description: "clear sky", icon: "Clear" },
      { description: "heavy rain shower", icon: "Rain" },
      { description: "thunderstorm", icon: "Thunderstorm" },
      { description: "hazy sunshine", icon: "Haze" },
    ];
    const c = conditions[Math.floor(Math.random() * conditions.length)];
    return {
      temp: Math.floor(Math.random() * 20) + 22,
      feelsLike: Math.floor(Math.random() * 20) + 20,
      humidity: Math.floor(Math.random() * 50) + 40,
      windSpeed: Math.floor(Math.random() * 40) + 10,
      description: c.description,
      icon: c.icon,
      pressure: Math.floor(Math.random() * 50) + 1000,
      visibility: Math.floor(Math.random() * 8) + 4,
    };
  }

  // ── Mock AI Responses ─────────────────────────────────────
  function getMockAIResponse(msg) {
    const lower = msg.toLowerCase();
    const responses = {
      flood: `🌊 **Flood Emergency Protocol Activated**\n\n**Immediate Actions:**\n1. Evacuate to higher ground immediately — do not wait\n2. Contact NDRF helpline: 011-24363260\n3. Avoid walking/driving through floodwater (even 15cm can knock you down)\n4. Turn off electricity at main switch before evacuating\n\n**Resources deployed:** 3 NDRF teams active in the region. State Disaster Response Fund activated. Rescue boats operational at designated points.\n\n*Stay tuned to All India Radio (AIR) for real-time updates.*`,
      earthquake: `🔴 **Seismic Alert — Response Protocol**\n\n**During shaking:** DROP-COVER-HOLD ON. Get under a sturdy table.\n**After shaking stops:** Exit carefully, avoid elevators. Check for gas leaks.\n\n**Emergency Contacts:**\n- NDMA: 1078 (toll-free)\n- IMD Seismology: 011-24619943\n- State SDRF Control Room: 1070\n\n**Assessment:** Aftershocks likely within 24 hours. Stay in open areas away from buildings.`,
      cyclone: `🌀 **Cyclone Emergency Advisory**\n\n**Pre-landfall (24-48 hrs):**\n- Stock 3-day emergency supplies (water, food, medicines)\n- Board up windows, secure loose objects\n- Know your nearest cyclone shelter\n\n**IMD Colour Codes:**\n🟢 Green — Be aware | 🟡 Yellow — Be prepared\n🟠 Orange — Be ready to act | 🔴 Red — Take action now\n\n**Evacuate:** If in coastal zone D1/D2, mandatory evacuation orders may apply. Contact local DM office.`,
      fire: `🔥 **Fire Emergency Protocol**\n\n**Immediate:** Call 101 (Fire) immediately. Do NOT use elevators.\n**Evacuation:** Crawl low under smoke. Feel doors before opening.\n**Industrial fire:** Maintain 500m exclusion zone. HAZCHEM protocols active.\n\n**Deployed Resources:** Fire tenders en route. SDRF hazmat team on standby.\n**Helplines:** Fire: 101 | Emergency: 112 | Disaster Cell: 1078`,
      default: `🛡️ **PralayShield AI — Disaster Intelligence**\n\nI'm analyzing current sensor data and weather patterns for your region.\n\n**Current Status:**\n- 🌡️ Temperature sensors: Nominal across 14 districts\n- 📊 Seismic activity: Low (< 2.5 Richter)\n- 💨 Wind alerts: Active in coastal Maharashtra & Odisha\n- 🌧️ Heavy rainfall warning: Northeast India\n\n**Recommendation:** Maintain vigilance. Pre-position rescue teams in flood-prone Bihar districts. Monitor IMD bulletins at mausam.imd.gov.in\n\nHow can I help with specific disaster scenarios?`
    };

    if (lower.includes('flood') || lower.includes('water')) return responses.flood;
    if (lower.includes('earthquake') || lower.includes('seismic') || lower.includes('tremor')) return responses.earthquake;
    if (lower.includes('cyclone') || lower.includes('storm') || lower.includes('hurricane')) return responses.cyclone;
    if (lower.includes('fire') || lower.includes('smoke') || lower.includes('blaze')) return responses.fire;
    return responses.default;
  }

  return { fetchWeather, fetchAllCitiesWeather, fetchAIResponse, fetchAIAnalysis, sendAlertEmail };
})();
