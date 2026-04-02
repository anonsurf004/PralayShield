// ============================================================
// PralayShield — Alert System
// Real-time alert feed, toast notifications, risk level
// ============================================================

const Alerts = (() => {
  const alertQueue = [];
  let alertCount = 0;

  // ── Predefined Alert Templates ────────────────────────────
  const ALERT_TEMPLATES = [
    {
      type: "critical",
      title: "🌊 Flash Flood Warning — Assam",
      desc: "Brahmaputra river water level rising rapidly. 12 villages at immediate risk. NDRF teams dispatched.",
      icon: "🌊",
      location: "Guwahati, Assam",
      tag: "Flood",
    },
    {
      type: "critical",
      title: "🔴 Seismic Activity — Magnitude 5.8",
      desc: "Earthquake detected near Pithoragarh, Uttarakhand. Aftershocks expected. Evacuation protocols activated.",
      icon: "🪨",
      location: "Uttarakhand",
      tag: "Seismic",
    },
    {
      type: "high",
      title: "⛈️ Cyclone Alert — Bay of Bengal",
      desc: "Cyclone Biparjoy approaching Odisha coast. Wind speed 142 km/h. IMD Red Alert issued.",
      icon: "🌀",
      location: "Puri, Odisha",
      tag: "Cyclone",
    },
    {
      type: "high",
      title: "🔥 Industrial Fire — Chennai Port",
      desc: "Chemical storage fire at Ennore Port. HAZCHEM protocol active. 500m exclusion zone enforced.",
      icon: "🔥",
      location: "Chennai, Tamil Nadu",
      tag: "Fire",
    },
    {
      type: "high",
      title: "💨 Air Quality Critical — Delhi",
      desc: "AQI reached 487 (Severe+). Smoke sensors showing 420 PPM. Schools and outdoor activities suspended.",
      icon: "💨",
      location: "New Delhi",
      tag: "Air",
    },
    {
      type: "medium",
      title: "⚗️ Gas Leak Detected — Bhopal",
      desc: "Industrial gas sensors indicate elevated LPG levels in BHEL industrial area. Containment initiated.",
      icon: "⚠️",
      location: "Bhopal, MP",
      tag: "Gas",
    },
    {
      type: "medium",
      title: "🌧️ Heavy Rainfall Warning — Mumbai",
      desc: "IMD predicts 150mm+ rainfall in 24 hours. Coastal areas and low-lying zones on alert.",
      icon: "🌧️",
      location: "Mumbai, Maharashtra",
      tag: "Rain",
    },
    {
      type: "medium",
      title: "🌊 Tsunami Watch — Andaman Islands",
      desc: "INCOIS issued tsunami watch after 6.2 magnitude quake in Indian Ocean. Coastal alert activated.",
      icon: "🌊",
      location: "Port Blair, A&N",
      tag: "Tsunami",
    },
    {
      type: "low",
      title: "🌡️ Heatwave Advisory — Rajasthan",
      desc: "Maximum temperatures touching 48°C in Barmer and Jaisalmer. Hydration and shade advisory issued.",
      icon: "☀️",
      location: "Barmer, Rajasthan",
      tag: "Heat",
    },
    {
      type: "low",
      title: "⚡ Power Grid Alert — Bihar",
      desc: "High load conditions detected in eastern grid. Rolling cuts may occur during peak hours.",
      icon: "⚡",
      location: "Patna, Bihar",
      tag: "Infrastructure",
    },
    {
      type: "low",
      title: "🦟 Disease Vector Alert — Kerala",
      desc: "Elevated dengue vector activity post-flooding. District health teams deployed for fumigation.",
      icon: "🏥",
      location: "Thrissur, Kerala",
      tag: "Health",
    },
    {
      type: "high",
      title: "⛰️ Landslide Risk — Himachal Pradesh",
      desc: "Unstable slopes detected post heavy rain in Kullu valley. Highway NH-3 under watch.",
      icon: "⛰️",
      location: "Kullu, HP",
      tag: "Landslide",
    },
  ];

  // ── Shuffle helper ────────────────────────────────────────
  function shuffle(arr) {
    return [...arr].sort(() => Math.random() - 0.5);
  }

  // ── Render Alert Feed ─────────────────────────────────────
  function renderAlertFeed() {
    const container = document.getElementById("alert-feed");
    if (!container) return;

    const shuffled = shuffle(ALERT_TEMPLATES);
    container.innerHTML = shuffled.map((a, i) => buildAlertHTML(a, i)).join('');
    alertCount = shuffled.length;
    updateAlertCount();
  }

  // ── Build Alert Item HTML ─────────────────────────────────
  function buildAlertHTML(alert, index = 0) {
    const timeAgo = getTimeAgo(index);
    const tagClass = `tag-${alert.type}`;
    const severityMap = { critical: "high", high: "med", medium: "low", low: "low" };
    return `
      <div class="alert-item ${alert.type}" style="animation-delay: ${index * 0.07}s;" data-location="${alert.location || 'India'}">
        <div class="alert-severity-icon">${alert.icon}</div>
        <div class="alert-body">
          <div class="alert-title">${alert.title}</div>
          <div class="alert-desc">${alert.desc}</div>
          <div class="alert-meta">
            <span class="alert-tag ${tagClass}">${alert.tag || alert.type.toUpperCase()}</span>
            <span>📍 ${alert.location || "India"}</span>
            <span>🕐 ${timeAgo}</span>
            ${(alert.type === 'critical' || alert.type === 'high') ? `<span style="font-size:0.68rem; color:#6366f1; font-weight:600;" title="Email forwarded to ${CONFIG.ADMIN_EMAIL}">📧 → ${CONFIG.ADMIN_EMAIL}</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  // ── Add New Alert (programmatic) ──────────────────────────
  function addAlert(alert) {
    const container = document.getElementById("alert-feed");
    if (!container) return;

    const el = document.createElement("div");
    el.innerHTML = buildAlertHTML(alert, 0);
    const item = el.firstElementChild;
    container.insertBefore(item, container.firstChild);

    alertCount++;
    updateAlertCount();

    // ══ GEO-ALERT FILTERING ══════════════════════════════════
    const geoActive = (typeof GeoAlert !== 'undefined' && GeoAlert.isActive);

    if (geoActive) {
      // Geo is ON → only notify user about alerts near them
      const isNearUser = GeoAlert.isAlertNearUser(alert);
      if (isNearUser) {
        GeoAlert.injectNearByBadge(item);   // Mark card with 📍 Near You
        GeoAlert.showGeoToast(alert);       // Distinct blue geo-toast
      }
      // Non-local alerts: add to feed silently, NO toast (filtered out)
    } else {
      // Geo is OFF → show regular critical/high toasts for everyone
      if (alert.type === "critical" || alert.type === "high") {
        showToast(alert.type, alert.title, alert.desc);
      }
    }

    // ══ AUTO-EMAIL FORWARDING (to all registered users in area) ══
    const severityRank = { critical: 3, high: 2, medium: 1, low: 0 };
    const minRank = severityRank[CONFIG.EMAIL_MIN_SEVERITY] ?? 2;
    if (severityRank[alert.type] >= minRank) {
      sendAlertToRegisteredUsers(alert);
    }
  }

  // ══ Send alert to ALL registered users in the alert's area ──────────
  // Calls the local backend which geo-filters users from users.xlsx
  // and dispatches emails via EmailJS REST API.
  async function sendAlertToRegisteredUsers(alert) {
    try {
      const loc = alert.location || 'India';
      // Parse state/district from the location string if possible
      const parts = loc.split(',').map(s => s.trim());
      const district = parts.length > 1 ? parts[0] : '';
      const state    = parts.length > 1 ? parts[parts.length - 1] : parts[0];

      const res = await fetch('http://localhost:3001/api/send-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title:       alert.title,
          location:    loc,
          severity:    alert.type,
          description: alert.desc,
          state,
          district,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.success && data.sent > 0) {
        showEmailSentNotice(`${alert.title} → ${data.sent} user(s)`);
        console.log(`📧 Geo-emails sent: ${data.sent}/${data.total} for [${state}]`);
      }
    } catch (_) {
      // Server may not be running — silently skip
    }
  }

  // ── Show Toast Notification ───────────────────────────────
  function showToast(type, title, desc) {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const icons = { critical: "🚨", high: "⚠️", medium: "ℹ️", success: "✅", warning: "⚠️" };
    const toastClasses = { critical: "toast-critical", high: "toast-warning", medium: "", success: "toast-success", warning: "toast-warning" };

    const toast = document.createElement("div");
    toast.className = `toast ${toastClasses[type] || ""}`;
    toast.innerHTML = `
      <div class="toast-icon">${icons[type] || "ℹ️"}</div>
      <div class="toast-body">
        <div class="toast-title">${title.replace(/^[^\w]*/, '').substring(0, 50)}</div>
        <div class="toast-desc">${desc.substring(0, 80)}...</div>
      </div>
    `;

    container.appendChild(toast);

    // Auto remove after 5 seconds
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(20px)";
        toast.style.transition = "all 0.3s ease";
        setTimeout(() => toast.remove(), 300);
      }
    }, 5000);
  }

  // ── Update Alert Count Badge ──────────────────────────────
  function updateAlertCount() {
    const badge = document.getElementById("alert-badge");
    if (badge) badge.textContent = alertCount;
  }

  // ── Auto-generate alerts periodically ────────────────────
  function startAutoAlerts() {
    setInterval(() => {
      const template = ALERT_TEMPLATES[Math.floor(Math.random() * ALERT_TEMPLATES.length)];
      addAlert(template);
    }, CONFIG.ALERT_UPDATE_INTERVAL);
  }

  // ── Ticker Content ────────────────────────────────────────
  function renderTicker() {
    const container = document.getElementById("ticker-content");
    if (!container) return;

    const items = [
      "🔴 CRITICAL: Brahmaputra flooding — Assam evacuation underway",
      "⚠️ HIGH: Cyclone approaching Odisha coast — Red Alert issued",
      "🌡️ Temperature spike in Rajasthan — 48°C recorded at Barmer",
      "⛈️ Thunderstorm warning for Mumbai and Pune",
      "🪨 Seismic activity 5.8R near Pithoragarh — Aftershocks expected",
      "💨 Delhi AQI critical — 487 recorded, severe health risk",
      "🌊 Tsunami watch lifted for Andaman Islands",
      "🔥 Industrial fire contained at Chennai Port — units deployed",
    ];

    // Duplicate for infinite scroll effect
    const doubled = [...items, ...items];
    container.innerHTML = doubled.map(item => `<span class="ticker-item">● ${item}</span>`).join('');
  }

  // ── Utility: Relative time ────────────────────────────────
  function getTimeAgo(index) {
    const units = [
      "just now", "2 min ago", "5 min ago", "12 min ago",
      "23 min ago", "41 min ago", "1 hr ago", "2 hrs ago",
      "3 hrs ago", "5 hrs ago", "8 hrs ago", "12 hrs ago",
    ];
    return units[index % units.length];
  }

  // ── Email-Sent Mini Notice ─────────────────────────────────
  function showEmailSentNotice(title) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.style.cssText = "border-left:3px solid #6366f1; background:rgba(99,102,241,0.05);";
    toast.innerHTML = `
      <div class="toast-icon">📧</div>
      <div class="toast-body">
        <div class="toast-title" style="color:#6366f1;">Email Forwarded</div>
        <div class="toast-desc">${title.replace(/^[^\w]*/, '').substring(0,45)}... → ${CONFIG.ADMIN_EMAIL}</div>
      </div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.opacity = "0"; toast.style.transform = "translateX(20px)";
        toast.style.transition = "all 0.3s ease";
        setTimeout(() => toast.remove(), 300);
      }
    }, 4000);
  }

  // ── Inject real data alert (from USGS / ReliefWeb / OpenAQ) ───
  // Skips duplicates based on title, marks as real-data source
  const _injectedTitles = new Set();
  function injectRealAlert(alert) {
    const key = alert.title?.substring(0, 60);
    if (_injectedTitles.has(key)) return;
    _injectedTitles.add(key);
    // Badge real-source alerts
    const enriched = {
      ...alert,
      tag: alert.tag || 'Real Data',
      desc: (alert.desc || '') + '\n\n🛰 Source: ' + (alert.source || 'Open Data'),
    };
    addAlert(enriched);
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    renderAlertFeed();
    renderTicker();
    // Forward initial critical/high alerts to all registered users in area
    setTimeout(() => {
      ALERT_TEMPLATES
        .filter(a => a.type === 'critical' || a.type === 'high')
        .slice(0, 3)
        .forEach((a, i) => setTimeout(() => sendAlertToRegisteredUsers(a), i * 2500));
    }, 3000);
    // Delay auto alerts slightly
    setTimeout(startAutoAlerts, 5000);
  }

  return { init, addAlert, injectRealAlert, showToast, ALERT_TEMPLATES };
})();
