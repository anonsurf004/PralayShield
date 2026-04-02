// ============================================================
// PralayShield — Sensor Dashboard Logic
// Manages sensor data, KPI cards, weather strip
// ============================================================

const Dashboard = (() => {
  // ── Sensor Definitions ────────────────────────────────────
  const SENSORS = [
    {
      id: "temp",
      name: "Temperature",
      location: "Mumbai Central",
      icon: "🌡️",
      unit: "°C",
      min: 20, max: 50,
      thresholds: { warning: 38, critical: 44 },
      color: "#f59e0b",
      gradient: "linear-gradient(135deg, #f59e0b, #ef4444)",
    },
    {
      id: "smoke",
      name: "Smoke Density",
      location: "Delhi Industrial",
      icon: "💨",
      unit: "PPM",
      min: 0, max: 500,
      thresholds: { warning: 200, critical: 350 },
      color: "#6366f1",
      gradient: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    },
    {
      id: "gas",
      name: "Gas Leakage",
      location: "Chennai Port",
      icon: "⚗️",
      unit: "PPM",
      min: 0, max: 1000,
      thresholds: { warning: 400, critical: 700 },
      color: "#10b981",
      gradient: "linear-gradient(135deg, #10b981, #06b6d4)",
    },
    {
      id: "seismic",
      name: "Seismic Activity",
      location: "Himalayan Belt",
      icon: "🪨",
      unit: "Richter",
      min: 0, max: 9,
      thresholds: { warning: 4.5, critical: 6.0 },
      color: "#ef4444",
      gradient: "linear-gradient(135deg, #ef4444, #dc2626)",
    },
    {
      id: "motion",
      name: "Motion Detection",
      location: "Coastline Kerala",
      icon: "🔍",
      unit: "Events/min",
      min: 0, max: 100,
      thresholds: { warning: 30, critical: 70 },
      color: "#3b82f6",
      gradient: "linear-gradient(135deg, #3b82f6, #2563eb)",
    },
    {
      id: "flood",
      name: "Flood Water Level",
      location: "Assam Brahmaputra",
      icon: "🌊",
      unit: "meters",
      min: 0, max: 15,
      thresholds: { warning: 7, critical: 11 },
      color: "#06b6d4",
      gradient: "linear-gradient(135deg, #06b6d4, #0891b2)",
    },
  ];

  // ── Sensor History (24 data points) ──────────────────────
  const sensorHistory = {};
  SENSORS.forEach(s => {
    sensorHistory[s.id] = Array.from({ length: 24 }, () => randomInRange(s.min, s.max * 0.6));
  });

  // ── KPI Data ──────────────────────────────────────────────
  const kpiData = {
    activeAlerts: 12,
    zonesMonitored: 247,
    respondersDeployed: 89,
    populationAtRisk: "1.4M",
  };

  // ── Utility ───────────────────────────────────────────────
  function randomInRange(min, max) {
    return Math.random() * (max - min) + min;
  }

  function getSensorStatus(sensor, value) {
    if (value >= sensor.thresholds.critical) return "critical";
    if (value >= sensor.thresholds.warning) return "warning";
    return "safe";
  }

  function getStatusBadgeHTML(status) {
    const map = {
      safe: '<span class="sensor-status-badge badge-safe">✓ Safe</span>',
      warning: '<span class="sensor-status-badge badge-warning">⚠ Warning</span>',
      critical: '<span class="sensor-status-badge badge-critical">🔴 Critical</span>',
    };
    return map[status] || map.safe;
  }

  function getWeatherIcon(iconCode) {
    const icons = {
      Clear: "☀️", Clouds: "⛅", Rain: "🌧️",
      Thunderstorm: "⛈️", Drizzle: "🌦️", Mist: "🌫️",
      Haze: "🌫️", Smoke: "💨", Fog: "🌁",
      Snow: "❄️", Tornado: "🌪️",
    };
    return icons[iconCode] || "🌤️";
  }

  // ── Render KPI Cards ──────────────────────────────────────
  function renderKPIs() {
    const container = document.getElementById("kpi-grid");
    if (!container) return;

    const kpis = [
      {
        label: "Active Alerts",
        value: kpiData.activeAlerts,
        icon: "🚨",
        trend: "+3 since yesterday",
        trendDir: "up",
        color: "var(--danger)",
        iconBg: "rgba(239,68,68,0.1)",
        iconColor: "var(--danger)",
        barColor: "linear-gradient(90deg, var(--danger), #f97316)",
      },
      {
        label: "Zones Monitored",
        value: kpiData.zonesMonitored,
        icon: "📡",
        trend: "All sensors active",
        trendDir: "neutral",
        color: "var(--accent-blue)",
        iconBg: "rgba(37,99,235,0.1)",
        iconColor: "var(--accent-blue)",
        barColor: "linear-gradient(90deg, var(--accent-blue), var(--accent-indigo))",
      },
      {
        label: "Responders Deployed",
        value: kpiData.respondersDeployed,
        icon: "🦺",
        trend: "12 more mobilizing",
        trendDir: "up",
        color: "var(--warning)",
        iconBg: "rgba(245,158,11,0.1)",
        iconColor: "var(--warning)",
        barColor: "linear-gradient(90deg, var(--warning), #f97316)",
      },
      {
        label: "Population at Risk",
        value: kpiData.populationAtRisk,
        icon: "👥",
        trend: "Coastal regions elevated",
        trendDir: "up",
        color: "var(--accent-purple)",
        iconBg: "rgba(124,58,237,0.1)",
        iconColor: "var(--accent-purple)",
        barColor: "linear-gradient(90deg, var(--accent-purple), var(--accent-indigo))",
      },
      {
        label: "Weather Stations",
        value: "1,240",
        icon: "🌦️",
        trend: "98.2% uptime",
        trendDir: "neutral",
        color: "var(--accent-cyan)",
        iconBg: "rgba(6,182,212,0.1)",
        iconColor: "var(--accent-cyan)",
        barColor: "linear-gradient(90deg, var(--accent-cyan), var(--accent-blue))",
      },
      {
        label: "Response Time",
        value: "4.2m",
        icon: "⚡",
        trend: "-0.8m improvement",
        trendDir: "down",
        color: "var(--success)",
        iconBg: "rgba(16,185,129,0.1)",
        iconColor: "var(--success)",
        barColor: "linear-gradient(90deg, var(--success), var(--accent-cyan))",
      },
    ];

    container.innerHTML = kpis.map((k, i) => `
      <div class="kpi-card" style="--kpi-color: ${k.barColor}; --kpi-icon-bg: ${k.iconBg}; --kpi-icon-color: ${k.iconColor};" id="kpi-${i}">
        <div class="kpi-icon">${k.icon}</div>
        <div class="kpi-value" id="kpi-val-${i}">${k.value}</div>
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-trend ${k.trendDir}">
          ${k.trendDir === "up" ? "↑" : k.trendDir === "down" ? "↓" : "→"} ${k.trend}
        </div>
        <div class="kpi-bg-icon">${k.icon}</div>
      </div>
    `).join('');
  }

  // ── Render Sensor Cards ───────────────────────────────────
  function renderSensorCards() {
    const container = document.getElementById("sensor-grid");
    if (!container) return;

    container.innerHTML = SENSORS.map(sensor => {
      const value = randomInRange(sensor.min, sensor.max * 0.65);
      const pct = ((value - sensor.min) / (sensor.max - sensor.min)) * 100;
      const status = getSensorStatus(sensor, value);
      const displayVal = sensor.id === "seismic" ? value.toFixed(1) : Math.round(value);

      return `
        <div class="sensor-card alert-${status}" id="sensor-${sensor.id}">
          <div class="sensor-header">
            <div class="sensor-name-group">
              <div class="sensor-icon" style="background: ${sensor.color}18; font-size: 1.4rem;">${sensor.icon}</div>
              <div>
                <div class="sensor-name">${sensor.name}</div>
                <div class="sensor-location">📍 ${sensor.location}</div>
              </div>
            </div>
            <div class="live-indicator"><div class="live-dot"></div> LIVE</div>
          </div>
          <div class="sensor-value-group">
            <div class="sensor-value" id="sv-${sensor.id}" style="color: ${sensor.color};">${displayVal}</div>
            <div class="sensor-unit">${sensor.unit}</div>
          </div>
          <div class="sensor-gauge">
            <div class="sensor-gauge-fill" id="sg-${sensor.id}" style="width: ${pct}%; background: ${sensor.gradient};"></div>
          </div>
          <div class="sensor-footer">
            ${getStatusBadgeHTML(status)}
            <span style="font-size: 0.72rem; color: var(--text-muted);">Updated just now</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // ── Update Sensor Values (live effect) ───────────────────
  function updateSensorValues() {
    SENSORS.forEach(sensor => {
      const baseVal = sensorHistory[sensor.id][sensorHistory[sensor.id].length - 1];
      const drift = (Math.random() - 0.5) * (sensor.max - sensor.min) * 0.08;
      let newVal = Math.max(sensor.min, Math.min(sensor.max, baseVal + drift));

      // Occasional spike for dramatic effect
      if (Math.random() < 0.05) {
        newVal = randomInRange(sensor.thresholds.warning, sensor.max);
      }

      sensorHistory[sensor.id].push(newVal);
      if (sensorHistory[sensor.id].length > 48) sensorHistory[sensor.id].shift();

      const status = getSensorStatus(sensor, newVal);
      const pct = ((newVal - sensor.min) / (sensor.max - sensor.min)) * 100;
      const displayVal = sensor.id === "seismic" ? newVal.toFixed(1) : Math.round(newVal);

      const valEl = document.getElementById(`sv-${sensor.id}`);
      const gaugeEl = document.getElementById(`sg-${sensor.id}`);
      const cardEl = document.getElementById(`sensor-${sensor.id}`);

      if (valEl) {
        valEl.textContent = displayVal;
        valEl.style.animation = "number-pop 0.3s ease";
        setTimeout(() => { if (valEl) valEl.style.animation = ""; }, 300);
      }
      if (gaugeEl) gaugeEl.style.width = `${pct}%`;
      if (cardEl) {
        cardEl.className = `sensor-card alert-${status}`;
        const badge = cardEl.querySelector('.sensor-status-badge');
        if (badge) badge.outerHTML = getStatusBadgeHTML(status);
      }

      // Trigger alert on critical spike
      if (status === "critical" && Math.random() < 0.3) {
        const alert = {
          type: "critical",
          title: `CRITICAL: ${sensor.name} Spike Detected`,
          desc: `${sensor.name} at ${sensor.location} reached ${displayVal} ${sensor.unit} — exceeds threshold`,
          icon: sensor.icon,
          location: sensor.location,
          tag: sensor.name,
        };
        Alerts.addAlert(alert);
        // Push to Firebase
        FirebaseDB.pushAlert(alert);
      }

      // Write latest sensor value to Firebase
      FirebaseDB.writeSensor(sensor.id, newVal);
    });

    // Update KPIs
    kpiData.activeAlerts = Math.max(8, kpiData.activeAlerts + Math.round((Math.random() - 0.4) * 2));
    const alertEl = document.getElementById("kpi-val-0");
    if (alertEl) alertEl.textContent = kpiData.activeAlerts;

    // Nav badge
    const badge = document.getElementById("alert-badge");
    if (badge) badge.textContent = kpiData.activeAlerts;
  }

  // ── Render Weather Strip ──────────────────────────────────
  async function renderWeatherStrip() {
    const container = document.getElementById("weather-strip");
    if (!container) return;

    // Show loading skeletons
    container.innerHTML = CONFIG.WEATHER_CITIES.map(c => `
      <div class="weather-card">
        <div class="weather-city">${c.name}</div>
        <div style="margin: 0.5rem 0; height: 2rem; width: 2rem; background: var(--border); border-radius: 50%; margin: 0.5rem auto;" class="skeleton"></div>
        <div style="height: 1.5rem; width: 60px; margin: 0.25rem auto;" class="skeleton"></div>
        <div style="height: 0.8rem; width: 80px; margin: 0.25rem auto;" class="skeleton"></div>
      </div>
    `).join('');

    try {
      const cities = await API.fetchAllCitiesWeather();
      container.innerHTML = cities.map(city => `
        <div class="weather-card">
          <div class="weather-city">${city.name}</div>
          <span class="weather-icon">${getWeatherIcon(city.icon)}</span>
          <div class="weather-temp">${city.temp}°C</div>
          <div class="weather-desc">${city.description}</div>
          <div class="weather-extra">
            <span>💧 ${city.humidity}%</span>
            <span>💨 ${city.windSpeed}km/h</span>
          </div>
        </div>
      `).join('');
    } catch (e) {
      console.error("Weather strip error:", e);
    }
  }

  // ── Get Sensor History ────────────────────────────────────
  function getSensorHistory() { return sensorHistory; }
  function getSensors() { return SENSORS; }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    renderKPIs();
    renderSensorCards();
    renderWeatherStrip();
    setInterval(updateSensorValues, CONFIG.SENSOR_UPDATE_INTERVAL);
    // Update weather every 5 minutes
    setInterval(renderWeatherStrip, 300000);
  }

  return { init, getSensorHistory, getSensors, renderWeatherStrip };
})();
