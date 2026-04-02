// ============================================================
// PralayShield — App Bootstrap & Navigation
// Main entry point connecting all modules
// ============================================================

const App = (() => {
  // ── Navigation ────────────────────────────────────────────
  function initNavigation() {
    const navLinks = document.querySelectorAll(".nav-link");
    navLinks.forEach(link => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const target = link.getAttribute("data-section");
        navigateTo(target);
      });
    });

    // Mobile hamburger
    const hamburger = document.getElementById("hamburger-btn");
    const mobileMenu = document.getElementById("mobile-menu");
    if (hamburger && mobileMenu) {
      hamburger.addEventListener("click", () => {
        mobileMenu.classList.toggle("open");
      });
    }

    // Default section
    navigateTo("dashboard");
  }

  function navigateTo(sectionId) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));

    // Show target
    const target = document.getElementById(`section-${sectionId}`);
    if (target) {
      target.classList.add('active');
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // Fix broadcast empty-space: broadcast section lives outside <main>
    // Hide main when broadcast shown to prevent min-height ghost space
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
      mainContent.style.display = sectionId === 'broadcast' ? 'none' : '';
    }

    // Update nav states
    document.querySelectorAll('.nav-link').forEach(l => {
      l.classList.toggle('active', l.getAttribute('data-section') === sectionId);
    });

    // Lazy-init maps/charts on first visit
    if (sectionId === 'map')       setTimeout(() => MapModule.init(), 100);
    if (sectionId === 'analytics') setTimeout(() => Charts.updateCharts(), 100);
    if (sectionId === 'broadcast') setTimeout(() => Broadcast.init(), 100);

    // Close mobile menu
    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileMenu) mobileMenu.classList.remove('open');
  }

  // ── Risk Gauge Canvas ─────────────────────────────────────
  function renderRiskGauge(canvasId, value, label, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;

    ctx.clearRect(0, 0, W, H);

    // Background arc
    ctx.beginPath();
    ctx.arc(W / 2, H, H * 0.9, Math.PI, 0, false);
    ctx.lineWidth = 14;
    ctx.strokeStyle = "rgba(148,163,184,0.15)";
    ctx.stroke();

    // Value arc
    const pct = Math.max(0, Math.min(1, value / 100));
    ctx.beginPath();
    ctx.arc(W / 2, H, H * 0.9, Math.PI, Math.PI + pct * Math.PI, false);
    ctx.lineWidth = 14;
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Center label
    ctx.fillStyle = color;
    ctx.font = `bold ${H * 0.32}px 'Orbitron', monospace`;
    ctx.textAlign = "center";
    ctx.fillText(Math.round(value) + "%", W / 2, H * 0.85);
  }

  // ── Authority Table ───────────────────────────────────────
  function renderAuthorityTable() {
    const tbody = document.getElementById("district-tbody");
    if (!tbody) return;

    const districts = [
      { name: "Guwahati", state: "Assam", risk: "critical", teams: 8, resources: "High", lastUpdate: "2 min" },
      { name: "Puri", state: "Odisha", risk: "critical", teams: 12, resources: "Critical", lastUpdate: "5 min" },
      { name: "Pithoragarh", state: "Uttarakhand", risk: "high", teams: 6, resources: "Medium", lastUpdate: "8 min" },
      { name: "Kullu", state: "Himachal Pradesh", risk: "high", teams: 4, resources: "Medium", lastUpdate: "12 min" },
      { name: "Mumbai", state: "Maharashtra", risk: "high", teams: 15, resources: "High", lastUpdate: "3 min" },
      { name: "Barmer", state: "Rajasthan", risk: "medium", teams: 3, resources: "Low", lastUpdate: "18 min" },
      { name: "Bhopal", state: "Madhya Pradesh", risk: "medium", teams: 5, resources: "Medium", lastUpdate: "22 min" },
      { name: "Ahmedabad", state: "Gujarat", risk: "medium", teams: 7, resources: "Medium", lastUpdate: "15 min" },
      { name: "Patna", state: "Bihar", risk: "low", teams: 4, resources: "High", lastUpdate: "30 min" },
      { name: "Thrissur", state: "Kerala", risk: "low", teams: 3, resources: "Medium", lastUpdate: "45 min" },
      { name: "Hyderabad", state: "Telangana", risk: "low", teams: 5, resources: "High", lastUpdate: "1 hr" },
      { name: "Bengaluru", state: "Karnataka", risk: "low", teams: 6, resources: "High", lastUpdate: "1 hr" },
    ];

    tbody.innerHTML = districts.map(d => `
      <tr>
        <td><strong>${d.name}</strong></td>
        <td style="color: var(--text-muted);">${d.state}</td>
        <td><span class="risk-pill risk-${d.risk}">${d.risk.charAt(0).toUpperCase() + d.risk.slice(1)}</span></td>
        <td><strong>${d.teams}</strong> <span style="color:var(--text-muted); font-size:0.75rem;">active</span></td>
        <td>
          <span style="display:inline-flex; align-items:center; gap:0.3rem; font-size:0.78rem; font-weight:600; color:${d.resources === 'Critical' ? 'var(--danger)' : d.resources === 'High' ? 'var(--success)' : d.resources === 'Medium' ? 'var(--warning)' : 'var(--text-muted)'}">
            ${d.resources === 'Critical' ? '🔴' : d.resources === 'High' ? '🟢' : d.resources === 'Medium' ? '🟡' : '⚪'}
            ${d.resources}
          </span>
        </td>
        <td style="color:var(--text-muted); font-size:0.78rem;">🕐 ${d.lastUpdate} ago</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="Alerts.showToast('medium', 'Contact sent', 'Notification dispatched to ${d.name} district authority')">
            📩 Contact
          </button>
        </td>
      </tr>
    `).join('');
  }

  // ── Response Teams ────────────────────────────────────────
  function renderResponseTeams() {
    const container = document.getElementById("response-teams");
    if (!container) return;

    const teams = [
      { name: "NDRF Battalion 3", icon: "🦺", deployed: 85, total: 100, status: "Active", color: "#ef4444", bgColor: "rgba(239,68,68,0.08)" },
      { name: "SDRF Maharashtra", icon: "🚁", deployed: 60, total: 80, status: "Standby", color: "#f59e0b", bgColor: "rgba(245,158,11,0.08)" },
      { name: "Coast Guard Fleet", icon: "⛵", deployed: 45, total: 60, status: "Deployed", color: "#2563eb", bgColor: "rgba(37,99,235,0.08)" },
      { name: "AIIMS Medical Team", icon: "🏥", deployed: 32, total: 50, status: "Active", color: "#10b981", bgColor: "rgba(16,185,129,0.08)" },
      { name: "Aerial Survey Unit", icon: "🛸", deployed: 8, total: 12, status: "Active", color: "#7c3aed", bgColor: "rgba(124,58,237,0.08)" },
    ];

    container.innerHTML = teams.map(t => `
      <div class="response-card">
        <div class="response-card-icon" style="background: ${t.bgColor}; font-size: 1.6rem;">${t.icon}</div>
        <div class="response-card-info">
          <div class="response-card-name">${t.name}</div>
          <div class="response-card-status">${t.deployed}/${t.total} personnel deployed • ${t.status}</div>
          <div class="response-progress">
            <div class="response-progress-fill" style="width: ${(t.deployed/t.total)*100}%; background: ${t.color};"></div>
          </div>
        </div>
        <span class="risk-pill" style="background: ${t.bgColor}; color: ${t.color}; border: 1px solid ${t.color}40; white-space:nowrap;">${t.status}</span>
      </div>
    `).join('');
  }

  // ── Recommendations ───────────────────────────────────────
  function renderRecommendations() {
    const container = document.getElementById("recommendations");
    if (!container) return;

    const recs = [
      {
        icon: "🌊",
        title: "Pre-position boats in Brahmaputra basin",
        priority: "URGENT",
        priorityClass: "risk-critical",
        desc: "Water levels 85% of danger mark. Deploy 15 motorboats at designated rescue points within 2 hours.",
        action: "Deploy Teams"
      },
      {
        icon: "📡",
        title: "Activate Emergency Alert System",
        priority: "HIGH",
        priorityClass: "risk-high",
        desc: "Issue SMS alerts to 2.3M residents in coastal Odisha via Common Alert Protocol (CAP).",
        action: "Send Alerts"
      },
      {
        icon: "🏥",
        title: "Stage medical supplies — Assam camps",
        priority: "HIGH",
        priorityClass: "risk-high",
        desc: "Pre-position 5 mobile medical units and 10,000 ORS packets at relief camps in Kamrup district.",
        action: "Coordinate"
      },
      {
        icon: "🛣️",
        title: "Alternative route advisory — NH-31",
        priority: "MEDIUM",
        priorityClass: "risk-medium",
        desc: "NH-31 vulnerable to submersion. Coordinate with NHAI for alternate route marking and signage.",
        action: "Notify NHAI"
      },
      {
        icon: "⚡",
        title: "Isolate power in flood-risk zones",
        priority: "MEDIUM",
        priorityClass: "risk-medium",
        desc: "Pre-emptively isolate power substations in 8 low-lying sub-divisions to prevent electrocution risk.",
        action: "Coordinate"
      },
    ];

    container.innerHTML = recs.map(r => `
      <div class="alert-item medium" style="border-left-color: transparent; padding: 1.25rem;">
        <div class="alert-severity-icon" style="background: var(--bg-primary); font-size:1.4rem;">${r.icon}</div>
        <div class="alert-body" style="flex:1;">
          <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.25rem;">
            <div class="alert-title">${r.title}</div>
            <span class="risk-pill ${r.priorityClass}">${r.priority}</span>
          </div>
          <div class="alert-desc">${r.desc}</div>
        </div>
        <button class="btn btn-outline btn-sm" style="flex-shrink:0;" onclick="Alerts.showToast('success', 'Action initiated', '${r.title} — response coordinated')">${r.action}</button>
      </div>
    `).join('');
  }

  // ── Risk Gauge Rendering ──────────────────────────────────
  function renderRiskGauges() {
    const gauges = [
      { id: "gauge-overall", value: 64, label: "Overall Risk", color: "#f59e0b" },
      { id: "gauge-flood", value: 82, label: "Flood Risk", color: "#2563eb" },
      { id: "gauge-seismic", value: 45, label: "Seismic Risk", color: "#ef4444" },
      { id: "gauge-weather", value: 58, label: "Weather Risk", color: "#7c3aed" },
    ];

    gauges.forEach(g => renderRiskGauge(g.id, g.value, g.label, g.color));
  }

  // ── Initialize Everything ──────────────────────────────────────────────────
  function init() {
    initNavigation();
    Dashboard.init();
    Alerts.init();
    Charts.init();
    Chatbot.init();
    renderAuthorityTable();
    renderResponseTeams();
    renderRecommendations();
    renderRiskGauges();
    Broadcast.init(); // Initialize broadcast center

    // ── GeoAlert: citizen location-aware alert system ──────
    if (typeof GeoAlert !== 'undefined') GeoAlert.init();

    // ── Raspberry Pi Sensor Node (192.168.137.146:5000) ──────
    // Polls live sensor readings from the Pi every 3 seconds
    // Falls back gracefully if Pi is offline
    if (typeof PiSensor !== 'undefined') {
      setTimeout(() => PiSensor.startPolling(), 2000); // let DOM settle first
    }

    // ══ Firebase: connect and register real-time listeners ══
    FirebaseDB.init().then(connected => {
      if (connected) {
        FirebaseDB.on('onAlert', alert => Alerts.addAlert(alert));
        FirebaseDB.on('onKPIs', kpis => {
          const badge = document.getElementById('alert-badge');
          if (badge && kpis.activeAlerts != null) badge.textContent = kpis.activeAlerts;
        });
      }
    });

    // ══ Real-Time Open-Source Data Cycle ══
    // Fetch: USGS seismic, OpenAQ air quality, OpenWeatherMap, ReliefWeb
    // First fetch after 4s (let UI settle), then every 5 minutes
    setTimeout(() => { RealData.fetchAll(); }, 4000);
    setInterval(() => { RealData.fetchAll(); }, 5 * 60 * 1000);

    // Map is init lazily on first visit
    setTimeout(() => {
      const mapSection = document.getElementById('section-map');
      if (mapSection && mapSection.classList.contains('active')) MapModule.init();
    }, 500);

    console.log('%c🛡️ PralayShield v2 Initialized', 'color:#2563eb;font-size:1.2rem;font-weight:bold;');
    console.log('%cReal-Time Data: USGS • OpenAQ • OpenWeatherMap • ReliefWeb • Firebase • 🍓 Raspberry Pi', 'color:#64748b;font-size:0.85rem;');
  }

  return { init, navigateTo };
})();

// ── Start App ──────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => App.init());
