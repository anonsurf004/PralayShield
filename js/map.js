// ============================================================
// PralayShield — OpenStreetMap / Leaflet Map Module
// Full dynamic map: zoom, pan, live markers, overlays
// Layers: flood zones, fire alerts, evacuation routes,
//         sensor positions, weather alert circles
// ============================================================

const MapModule = (() => {
  let map = null;
  let initialized = false;
  let updateInterval = null;

  // ── Layer Groups ──────────────────────────────────────────
  const layers = {
    floodZones:       null,
    fireAlerts:       null,
    evacuationRoutes: null,
    sensorMarkers:    null,
    weatherAlerts:    null,
    seismicZones:     null,
    rescueTeams:      null,
  };

  // ── Active layer state ────────────────────────────────────
  const layerState = {
    floodZones: true,
    fireAlerts: true,
    evacuationRoutes: true,
    sensorMarkers: true,
    weatherAlerts: true,
    seismicZones: true,
    rescueTeams: true,
  };

  // ══════════════════════════════════════════════════════════
  //  DATA DEFINITIONS
  // ══════════════════════════════════════════════════════════

  // Flood Zones (polygon-based)
  const FLOOD_ZONES = [
    {
      id: "flood-1", name: "Brahmaputra Flood Plain",
      center: [26.1445, 91.7362], radius: 80000,
      severity: "critical", color: "#1d4ed8",
      fillColor: "#3b82f6", fillOpacity: 0.18,
      population: "340,000", level: "8.4m",
      status: "Evacuation Active",
    },
    {
      id: "flood-2", name: "Ganga Flood Zone — Bihar",
      center: [25.5941, 85.1376], radius: 65000,
      severity: "high", color: "#1d4ed8",
      fillColor: "#60a5fa", fillOpacity: 0.14,
      population: "520,000", level: "5.9m",
      status: "Alert Issued",
    },
    {
      id: "flood-3", name: "West Bengal Lower Delta",
      center: [22.5726, 88.3639], radius: 55000,
      severity: "medium", color: "#2563eb",
      fillColor: "#93c5fd", fillOpacity: 0.12,
      population: "430,000", level: "3.2m",
      status: "Monitoring",
    },
    {
      id: "flood-4", name: "Godavari Flood Basin",
      center: [16.9891, 81.7850], radius: 50000,
      severity: "high", color: "#1d4ed8",
      fillColor: "#60a5fa", fillOpacity: 0.15,
      population: "190,000", level: "4.8m",
      status: "Warning",
    },
  ];

  // Fire Alert Locations
  const FIRE_ALERTS = [
    { id: "fire-1", name: "Chennai Ennore Port Fire", lat: 13.2257, lng: 80.3230, severity: "critical", desc: "Chemical storage fire — HAZCHEM active", area: "500m exclusion zone" },
    { id: "fire-2", name: "Ahmedabad Industrial Fire", lat: 23.1235, lng: 72.5800, severity: "high", desc: "Factory blaze — fire brigade deployed", area: "200m cordon" },
    { id: "fire-3", name: "Raipur Forest Fire", lat: 21.2514, lng: 81.6296, severity: "medium", desc: "Forest fire spreading northward", area: "3km perimeter" },
    { id: "fire-4", name: "Mumbai Slum Fire", lat: 19.0550, lng: 72.8468, severity: "high", desc: "Residential area fire — 400 families displaced", area: "1km zone" },
    { id: "fire-5", name: "Odisha Coal Mine Fire", lat: 21.9800, lng: 85.1000, severity: "medium", desc: "Underground coal fire — ongoing", area: "Mine area" },
  ];

  // Evacuation Routes (polylines)
  const EVACUATION_ROUTES = [
    {
      id: "evac-1", name: "Guwahati — Nagaon Evacuation Corridor",
      points: [[26.1445, 91.7362], [26.0737, 91.5975], [26.1504, 92.6932]],
      status: "Active", capacity: "50,000 persons/hr", type: "primary",
    },
    {
      id: "evac-2", name: "Puri Coastal Escape Route",
      points: [[19.8135, 85.8312], [20.2961, 85.8245], [20.9517, 85.0985]],
      status: "Active", capacity: "35,000 persons/hr", type: "primary",
    },
    {
      id: "evac-3", name: "Mumbai Flood Relief NH-48",
      points: [[19.0760, 72.8777], [18.9220, 72.8347], [18.5204, 73.8567]],
      status: "Open", capacity: "80,000 vehicles/hr", type: "secondary",
    },
    {
      id: "evac-4", name: "Kolkata — Durgapur Safety Corridor",
      points: [[22.5726, 88.3639], [22.9516, 87.8688], [23.4833, 87.3183]],
      status: "Standby", capacity: "25,000 persons/hr", type: "secondary",
    },
    {
      id: "evac-5", name: "Patna — Vaishali Emergency Route",
      points: [[25.5941, 85.1376], [25.6900, 85.2000], [25.8000, 85.3200]],
      status: "Open", capacity: "20,000 persons/hr", type: "primary",
    },
  ];

  // Sensor Positions (live — positions drift slightly over time)
  const SENSOR_POSITIONS = [
    { id: "sen-1", name: "Brahmaputra River Gauge", lat: 26.1445, lng: 91.7362, type: "flood", status: "critical", value: "8.4m", unit: "water level" },
    { id: "sen-2", name: "Delhi Air Quality Hub", lat: 28.6139, lng: 77.2090, type: "air", status: "warning", value: "487", unit: "AQI" },
    { id: "sen-3", name: "Mumbai Coastal Wave Sensor", lat: 18.9220, lng: 72.8347, type: "wave", status: "online", value: "1.2m", unit: "wave height" },
    { id: "sen-4", name: "Himalayan Seismograph HI-3", lat: 31.1048, lng: 77.1734, type: "seismic", status: "warning", value: "3.8R", unit: "Richter" },
    { id: "sen-5", name: "Chennai Temp Sensor", lat: 13.0827, lng: 80.2707, type: "temp", status: "warning", value: "41°C", unit: "temperature" },
    { id: "sen-6", name: "Hyderabad Multi-Sensor", lat: 17.3850, lng: 78.4867, type: "multi", status: "online", value: "Normal", unit: "" },
    { id: "sen-7", name: "Kolkata Smoke Detector", lat: 22.5726, lng: 88.3639, type: "smoke", status: "online", value: "142 PPM", unit: "smoke" },
    { id: "sen-8", name: "Lucknow Ground Motion", lat: 26.8467, lng: 80.9462, type: "seismic", status: "online", value: "1.4R", unit: "Richter" },
    { id: "sen-9", name: "Ahmedabad Gas Sensor", lat: 23.0225, lng: 72.5714, type: "gas", status: "critical", value: "720 PPM", unit: "gas" },
    { id: "sen-10", name: "Bhubaneswar Coast Guard", lat: 20.2961, lng: 85.8245, type: "wave", status: "warning", value: "3.1m", unit: "wave height" },
    { id: "sen-11", name: "Jaipur Heat Sensor", lat: 26.9124, lng: 75.7873, type: "temp", status: "warning", value: "46°C", unit: "temperature" },
    { id: "sen-12", name: "Bengaluru Urban Monitor", lat: 12.9716, lng: 77.5946, type: "multi", status: "online", value: "Normal", unit: "" },
  ];

  // Weather Alert Circles
  const WEATHER_ALERTS = [
    { id: "wx-1", name: "Cyclone Biparjoy — Bay of Bengal", lat: 20.3, lng: 88.0, radius: 200000, type: "cyclone", severity: "critical", color: "#7c3aed", wind: "142 km/h", landfall: "18 hrs" },
    { id: "wx-2", name: "Heavy Rainfall — Northeast India", lat: 26.5, lng: 94.0, radius: 150000, type: "rain", severity: "high", color: "#2563eb", rainfall: "180mm/24hr", warning: "IMD Red" },
    { id: "wx-3", name: "Heatwave — Rajasthan", lat: 27.5, lng: 73.5, radius: 180000, type: "heat", severity: "high", color: "#f59e0b", temp: "48°C", advisory: "Stay Indoors" },
    { id: "wx-4", name: "Thunderstorm — Maharashtra", lat: 19.5, lng: 76.5, radius: 100000, type: "storm", severity: "medium", color: "#6366f1", lightning: "High Risk", hail: "Possible" },
    { id: "wx-5", name: "Dense Fog — Indo-Gangetic Plain", lat: 27.0, lng: 81.5, radius: 220000, type: "fog", severity: "medium", color: "#64748b", visibility: "<50m", duration: "6–10 AM" },
  ];

  // Seismic Zones (heavy geological risk)
  const SEISMIC_ZONES = [
    { id: "seis-1", name: "Himalayan Seismic Zone V", center: [31.1048, 77.1734], radius: 180000, severity: "extreme", color: "#dc2626", magnitude: "Zone V", risk: "Very High" },
    { id: "seis-2", name: "Gujarat Seismic Zone III", center: [23.2156, 72.6369], radius: 120000, severity: "high", color: "#ea580c", magnitude: "Zone III", risk: "High" },
    { id: "seis-3", name: "Andaman Seismic Belt", center: [11.7401, 92.6590], radius: 90000, severity: "high", color: "#ea580c", magnitude: "Zone V", risk: "Very High" },
    { id: "seis-4", name: "Koyna Seismic Zone", center: [17.4000, 73.7500], radius: 60000, severity: "medium", color: "#d97706", magnitude: "Zone IV", risk: "Moderate" },
  ];

  // Rescue Teams (mobile — positions update)
  const RESCUE_TEAMS = [
    { id: "rescue-1", name: "NDRF Battalion 3 HQ", lat: 26.2, lng: 91.8, type: "ndrf", status: "active", personnel: 85 },
    { id: "rescue-2", name: "Coast Guard Vessel CG-47", lat: 20.15, lng: 86.1, type: "coast-guard", status: "deployed", personnel: 24 },
    { id: "rescue-3", name: "SDRF Maharashtra Team", lat: 19.25, lng: 73.0, type: "sdrf", status: "standby", personnel: 60 },
    { id: "rescue-4", name: "Air Force Rescue Heli-12", lat: 28.5, lng: 77.1, type: "air", status: "active", personnel: 8 },
    { id: "rescue-5", name: "Army Relief Column", lat: 25.7, lng: 85.2, type: "army", status: "moving", personnel: 200 },
  ];

  // ══════════════════════════════════════════════════════════
  //  CUSTOM ICONS (SVG-based DivIcons)
  // ══════════════════════════════════════════════════════════

  function makeSensorIcon(type, status) {
    const colors = { critical: "#ef4444", warning: "#f59e0b", online: "#10b981" };
    const icons = { flood: "🌊", air: "💨", wave: "⛵", seismic: "🪨", temp: "🌡️", multi: "📡", smoke: "💨", gas: "⚗️" };
    const color = colors[status] || "#10b981";
    const emoji = icons[type] || "📡";
    const pulse = status === "critical" ? `animation:sensorPulse 1.5s ease infinite;` : "";

    return L.divIcon({
      className: "",
      html: `
        <div style="position:relative; width:36px; height:36px;">
          ${status === "critical" ? `<div style="position:absolute;inset:-6px;border-radius:50%;background:${color}25;animation:sensorPulse 1.5s ease infinite;"></div>` : ""}
          <div style="
            width:36px; height:36px; border-radius:50%;
            background:white; border:2.5px solid ${color};
            display:flex; align-items:center; justify-content:center;
            font-size:1rem; box-shadow:0 2px 8px ${color}60;
            ${pulse}
          ">${emoji}</div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -20],
    });
  }

  function makeFireIcon(severity) {
    const size = severity === "critical" ? 44 : severity === "high" ? 38 : 32;
    const glow = severity === "critical" ? "0 0 12px #ef4444, 0 0 24px #ef444466" : "0 2px 8px #f9731660";
    return L.divIcon({
      className: "",
      html: `
        <div style="position:relative; width:${size}px; height:${size}px;">
          <div style="position:absolute;inset:-8px;border-radius:50%;background:#ef444420;animation:fireRing 2s ease infinite;"></div>
          <div style="
            width:${size}px; height:${size}px; border-radius:50%;
            background:linear-gradient(135deg,#f97316,#ef4444);
            display:flex; align-items:center; justify-content:center;
            font-size:${size * 0.45}px; box-shadow:${glow};
            animation:firePulse 1s ease infinite;
          ">🔥</div>
        </div>
      `,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      popupAnchor: [0, -size / 2 - 4],
    });
  }

  function makeRescueIcon(type, status) {
    const typeMap = { ndrf: { emoji: "🦺", color: "#2563eb" }, "coast-guard": { emoji: "⛵", color: "#0891b2" }, sdrf: { emoji: "🚒", color: "#f59e0b" }, air: { emoji: "🚁", color: "#7c3aed" }, army: { emoji: "🪖", color: "#16a34a" } };
    const { emoji, color } = typeMap[type] || { emoji: "🚨", color: "#ef4444" };
    const isMoving = status === "moving";
    return L.divIcon({
      className: "",
      html: `
        <div style="
          width:40px; height:40px; border-radius:8px;
          background:white; border:2px solid ${color};
          display:flex; align-items:center; justify-content:center;
          font-size:1.2rem; box-shadow:0 2px 12px ${color}40;
          ${isMoving ? "animation:moveMarker 2s ease infinite;" : ""}
        ">${emoji}</div>
        ${isMoving ? `<div style="text-align:center;font-size:0.55rem;color:${color};font-weight:700;margin-top:1px;">MOVING</div>` : ""}
      `,
      iconSize: [40, isMoving ? 52 : 40],
      iconAnchor: [20, isMoving ? 26 : 20],
      popupAnchor: [0, -24],
    });
  }

  // ══════════════════════════════════════════════════════════
  //  POPUP BUILDERS
  // ══════════════════════════════════════════════════════════

  function floodPopup(zone) {
    const sevColor = { critical: "#ef4444", high: "#f59e0b", medium: "#3b82f6" }[zone.severity] || "#3b82f6";
    return `
      <div style="font-family:Inter,sans-serif; min-width:200px; padding:0.25rem;">
        <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:1rem; margin-bottom:0.5rem;">🌊 ${zone.name}</div>
        <div style="display:inline-block; padding:0.15rem 0.5rem; border-radius:99px; background:${sevColor}15; border:1px solid ${sevColor}40; color:${sevColor}; font-size:0.7rem; font-weight:700; margin-bottom:0.5rem;">${zone.severity.toUpperCase()}</div>
        <table style="width:100%; font-size:0.75rem; border-collapse:collapse;">
          <tr><td style="color:#64748b; padding:2px 0;">👥 Population at risk</td><td style="font-weight:700; text-align:right;">${zone.population}</td></tr>
          <tr><td style="color:#64748b; padding:2px 0;">📏 Water level</td><td style="font-weight:700; text-align:right; color:#2563eb;">${zone.level}</td></tr>
          <tr><td style="color:#64748b; padding:2px 0;">📋 Status</td><td style="font-weight:700; text-align:right; color:${sevColor};">${zone.status}</td></tr>
        </table>
      </div>
    `;
  }

  function firePopup(fire) {
    const sevColor = { critical: "#ef4444", high: "#f97316", medium: "#f59e0b" }[fire.severity] || "#f97316";
    return `
      <div style="font-family:Inter,sans-serif; min-width:190px; padding:0.25rem;">
        <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:1rem; margin-bottom:0.4rem;">🔥 ${fire.name}</div>
        <div style="font-size:0.75rem; color:#475569; margin-bottom:0.4rem;">${fire.desc}</div>
        <div style="font-size:0.72rem; color:${sevColor}; font-weight:600;">🚧 ${fire.area}</div>
        <div style="margin-top:0.4rem; font-size:0.65rem; color:#94a3b8;">Severity: <strong style="color:${sevColor};">${fire.severity.toUpperCase()}</strong></div>
      </div>
    `;
  }

  function sensorPopup(s) {
    const sevColor = { critical: "#ef4444", warning: "#f59e0b", online: "#10b981" }[s.status] || "#10b981";
    return `
      <div style="font-family:Inter,sans-serif; min-width:180px; padding:0.25rem;">
        <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:0.95rem; margin-bottom:0.4rem;">📡 ${s.name}</div>
        <div style="font-size:1.4rem; font-weight:900; font-family:'Courier New',monospace; color:${sevColor}; margin:0.3rem 0;">${s.value}</div>
        <div style="font-size:0.7rem; color:#94a3b8;">${s.unit}</div>
        <div style="margin-top:0.4rem; display:flex; align-items:center; gap:0.4rem; font-size:0.72rem; font-weight:700; color:${sevColor};">
          <span style="width:8px;height:8px;border-radius:50%;background:${sevColor};display:inline-block;animation:pulse 1.5s ease infinite;"></span>
          ${s.status.toUpperCase()} — LIVE
        </div>
      </div>
    `;
  }

  function weatherPopup(wx) {
    const sevColor = { critical: "#7c3aed", high: "#2563eb", medium: "#f59e0b" }[wx.severity] || "#3b82f6";
    const details = wx.wind ? `💨 Wind: <strong>${wx.wind}</strong><br>🕐 Landfall in: <strong>${wx.landfall}</strong>` :
                    wx.rainfall ? `🌧️ Rainfall: <strong>${wx.rainfall}</strong><br>⚠️ IMD: <strong>${wx.warning}</strong>` :
                    wx.temp ? `🌡️ Max temp: <strong>${wx.temp}</strong><br>💡 ${wx.advisory}` :
                    wx.visibility ? `👁️ Visibility: <strong>${wx.visibility}</strong><br>🕐 Duration: <strong>${wx.duration}</strong>` :
                    `⚡ Lightning: <strong>${wx.lightning}</strong><br>🌨️ Hail: <strong>${wx.hail}</strong>`;
    return `
      <div style="font-family:Inter,sans-serif; min-width:190px; padding:0.25rem;">
        <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:0.95rem; margin-bottom:0.4rem;">${wx.name}</div>
        <div style="font-size:0.75rem; color:#475569; line-height:1.6;">${details}</div>
        <div style="margin-top:0.4rem; font-size:0.68rem; color:${sevColor}; font-weight:700;">⚠️ ${wx.severity.toUpperCase()} ALERT</div>
      </div>
    `;
  }

  function evacuationPopup(route) {
    const color = route.type === "primary" ? "#10b981" : "#f59e0b";
    return `
      <div style="font-family:Inter,sans-serif; min-width:180px; padding:0.25rem;">
        <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:0.95rem; margin-bottom:0.4rem;">🛣️ ${route.name}</div>
        <table style="font-size:0.75rem; width:100%;">
          <tr><td style="color:#64748b;">Status</td><td style="font-weight:700; color:${color}; text-align:right;">${route.status}</td></tr>
          <tr><td style="color:#64748b;">Capacity</td><td style="font-weight:700; text-align:right;">${route.capacity}</td></tr>
          <tr><td style="color:#64748b;">Type</td><td style="text-align:right; text-transform:uppercase; font-size:0.65rem; font-weight:700; color:${color};">${route.type}</td></tr>
        </table>
      </div>
    `;
  }

  function rescuePopup(team) {
    const color = { active: "#10b981", deployed: "#2563eb", standby: "#f59e0b", moving: "#7c3aed" }[team.status] || "#64748b";
    return `
      <div style="font-family:Inter,sans-serif; min-width:170px; padding:0.25rem;">
        <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:0.95rem; margin-bottom:0.4rem;">${team.name}</div>
        <table style="font-size:0.75rem; width:100%;">
          <tr><td style="color:#64748b;">Status</td><td style="font-weight:700; color:${color}; text-align:right;">${team.status.toUpperCase()}</td></tr>
          <tr><td style="color:#64748b;">Personnel</td><td style="font-weight:700; text-align:right;">${team.personnel}</td></tr>
        </table>
      </div>
    `;
  }

  // ══════════════════════════════════════════════════════════
  //  LAYER RENDERING
  // ══════════════════════════════════════════════════════════

  function buildFloodLayer() {
    const group = L.layerGroup();
    FLOOD_ZONES.forEach(zone => {
      const circle = L.circle(zone.center, {
        radius: zone.radius,
        color: zone.color,
        weight: 2,
        dashArray: "6 4",
        fillColor: zone.fillColor,
        fillOpacity: zone.fillOpacity,
        className: "flood-zone-circle",
      }).bindPopup(floodPopup(zone), { maxWidth: 260 });

      // Animated inner ripple
      const innerCircle = L.circle(zone.center, {
        radius: zone.radius * 0.35,
        color: zone.color,
        weight: 1.5,
        fillColor: zone.fillColor,
        fillOpacity: 0.22,
        dashArray: "3 3",
      });

      group.addLayer(innerCircle);
      group.addLayer(circle);
    });
    return group;
  }

  function buildFireLayer() {
    const group = L.layerGroup();
    FIRE_ALERTS.forEach(fire => {
      const marker = L.marker([fire.lat, fire.lng], { icon: makeFireIcon(fire.severity) })
        .bindPopup(firePopup(fire), { maxWidth: 240 });
      group.addLayer(marker);

      // Danger radius ring
      const dangerRadius = fire.severity === "critical" ? 8000 : fire.severity === "high" ? 4000 : 2000;
      const ring = L.circle([fire.lat, fire.lng], {
        radius: dangerRadius,
        color: "#ef4444",
        weight: 1.5,
        dashArray: "4 4",
        fillColor: "#ef4444",
        fillOpacity: 0.06,
      });
      group.addLayer(ring);
    });
    return group;
  }

  function buildEvacuationLayer() {
    const group = L.layerGroup();
    EVACUATION_ROUTES.forEach(route => {
      const color = route.type === "primary" ? "#10b981" : "#f59e0b";
      const dashArray = route.type === "primary" ? null : "8 5";

      const line = L.polyline(route.points, {
        color,
        weight: 4,
        opacity: 0.85,
        dashArray,
        lineJoin: "round",
        lineCap: "round",
      }).bindPopup(evacuationPopup(route), { maxWidth: 240 });

      // Arrow decorators on the line (direction indicators)
      const arrowLine = L.polyline(route.points, {
        color,
        weight: 2,
        opacity: 0.4,
        dashArray: "1 15",
      });

      group.addLayer(arrowLine);
      group.addLayer(line);

      // Start/End markers
      const startPt = route.points[0];
      const endPt = route.points[route.points.length - 1];
      [
        { pt: startPt, label: "🚩 Start" },
        { pt: endPt, label: "✅ Assembly" },
      ].forEach(({ pt, label }) => {
        const marker = L.circleMarker(pt, {
          radius: 7, color, weight: 2, fillColor: "white", fillOpacity: 1,
        }).bindTooltip(label, { permanent: false, direction: "top" });
        group.addLayer(marker);
      });
    });
    return group;
  }

  function buildSensorLayer() {
    const group = L.layerGroup();
    SENSOR_POSITIONS.forEach(s => {
      const marker = L.marker([s.lat, s.lng], {
        icon: makeSensorIcon(s.type, s.status),
        zIndexOffset: 500,
      }).bindPopup(sensorPopup(s), { maxWidth: 220 });
      marker._sensorId = s.id;
      group.addLayer(marker);
    });
    return group;
  }

  function buildWeatherLayer() {
    const group = L.layerGroup();
    WEATHER_ALERTS.forEach(wx => {
      const circle = L.circle([wx.lat, wx.lng], {
        radius: wx.radius,
        color: wx.color,
        weight: 1.5,
        dashArray: "8 6",
        fillColor: wx.color,
        fillOpacity: 0.08,
      }).bindPopup(weatherPopup(wx), { maxWidth: 240 });

      // Inner intensity ring
      const inner = L.circle([wx.lat, wx.lng], {
        radius: wx.radius * 0.3,
        color: wx.color,
        weight: 1,
        fillColor: wx.color,
        fillOpacity: 0.12,
        dashArray: "3 3",
      });

      group.addLayer(inner);
      group.addLayer(circle);

      // Label marker at center
      const label = L.marker([wx.lat, wx.lng], {
        icon: L.divIcon({
          className: "",
          html: `<div style="
            background:white; border:1.5px solid ${wx.color};
            border-radius:8px; padding:3px 8px;
            font-size:0.68rem; font-weight:700; color:${wx.color};
            white-space:nowrap; box-shadow:0 2px 8px ${wx.color}30;
          ">${wx.type === "cyclone" ? "🌀" : wx.type === "rain" ? "🌧️" : wx.type === "heat" ? "🌡️" : wx.type === "fog" ? "🌫️" : "⛈️"} ${wx.name.split("—")[0].trim()}</div>`,
          iconAnchor: [70, 10],
        }),
      });
      group.addLayer(label);
    });
    return group;
  }

  function buildSeismicLayer() {
    const group = L.layerGroup();
    SEISMIC_ZONES.forEach(zone => {
      const circle = L.circle(zone.center, {
        radius: zone.radius,
        color: zone.color,
        weight: 2,
        dashArray: "5 3",
        fillColor: zone.color,
        fillOpacity: 0.09,
      }).bindPopup(`
        <div style="font-family:Inter,sans-serif; min-width:170px; padding:0.25rem;">
          <div style="font-family:Rajdhani,sans-serif; font-weight:700; font-size:1rem; margin-bottom:0.4rem;">🪨 ${zone.name}</div>
          <table style="font-size:0.75rem; width:100%;">
            <tr><td style="color:#64748b;">Zone</td><td style="font-weight:700; text-align:right;">${zone.magnitude}</td></tr>
            <tr><td style="color:#64748b;">Risk</td><td style="font-weight:700; text-align:right; color:${zone.color};">${zone.risk}</td></tr>
          </table>
        </div>
      `, { maxWidth: 220 });
      group.addLayer(circle);
    });
    return group;
  }

  function buildRescueLayer() {
    const group = L.layerGroup();
    RESCUE_TEAMS.forEach(team => {
      const marker = L.marker([team.lat, team.lng], {
        icon: makeRescueIcon(team.type, team.status),
        zIndexOffset: 800,
      }).bindPopup(rescuePopup(team), { maxWidth: 210 });
      marker._rescueId = team.id;
      group.addLayer(marker);
    });
    return group;
  }

  // ══════════════════════════════════════════════════════════
  //  LIVE UPDATES — marker position drift + value refreshes
  // ══════════════════════════════════════════════════════════

  function startLiveUpdates() {
    updateInterval = setInterval(() => {
      // Drift rescue team positions (simulate movement)
      if (layers.rescueTeams) {
        layers.rescueTeams.eachLayer(marker => {
          if (!marker._rescueId) return;
          const team = RESCUE_TEAMS.find(t => t.id === marker._rescueId);
          if (!team || team.status !== "moving") return;
          const latDrift = (Math.random() - 0.5) * 0.04;
          const lngDrift = (Math.random() - 0.5) * 0.04;
          team.lat += latDrift;
          team.lng += lngDrift;
          marker.setLatLng([team.lat, team.lng]);
        });
      }

      // Update sensor values & re-render popup content
      if (layers.sensorMarkers) {
        SENSOR_POSITIONS.forEach(s => {
          // Randomly flicker status for dramatic effect
          const roll = Math.random();
          if (roll < 0.05) {
            s.status = "critical";
            s.value = getRandomSensorValue(s.type, "critical");
          } else if (roll < 0.2) {
            s.status = "warning";
            s.value = getRandomSensorValue(s.type, "warning");
          } else {
            s.status = "online";
            s.value = getRandomSensorValue(s.type, "online");
          }
        });

        // Rebuild sensor layer so icons update
        layers.sensorMarkers.clearLayers();
        SENSOR_POSITIONS.forEach(s => {
          const marker = L.marker([s.lat, s.lng], {
            icon: makeSensorIcon(s.type, s.status),
            zIndexOffset: 500,
          }).bindPopup(sensorPopup(s), { maxWidth: 220 });
          marker._sensorId = s.id;
          layers.sensorMarkers.addLayer(marker);
        });
      }

      // Occasionally simulate a new fire alert notification
      if (Math.random() < 0.12) {
        Alerts.showToast("critical", "🔥 Fire Alert Updated", `${FIRE_ALERTS[Math.floor(Math.random() * FIRE_ALERTS.length)].name} — status changed`);
      }

      // Update weather label opacity to simulate animation
      if (layers.weatherAlerts) {
        layers.weatherAlerts.eachLayer(layer => {
          if (layer.setOpacity) {
            layer.setOpacity(0.7 + Math.random() * 0.3);
          }
        });
      }

    }, CONFIG.SENSOR_UPDATE_INTERVAL);
  }

  function getRandomSensorValue(type, status) {
    const ranges = {
      flood: { critical: "10.2–12.4m", warning: "6.5–9.8m", online: "2.1–5.0m" },
      air: { critical: "420–500 AQI", warning: "200–400 AQI", online: "80–150 AQI" },
      wave: { critical: "4.5–6.0m", warning: "2.5–4.0m", online: "0.5–2.0m" },
      seismic: { critical: "5.8–7.2R", warning: "3.5–5.5R", online: "0.5–3.0R" },
      temp: { critical: "44–50°C", warning: "38–43°C", online: "25–36°C" },
      smoke: { critical: "380–500 PPM", warning: "200–370 PPM", online: "20–180 PPM" },
      gas: { critical: "700–950 PPM", warning: "400–680 PPM", online: "50–380 PPM" },
      multi: { critical: "ALERT", warning: "Warning", online: "Normal" },
    };
    const range = (ranges[type] || ranges.multi)[status];
    const parts = range.split("–");
    if (parts.length === 2) {
      const min = parseFloat(parts[0]);
      const max = parseFloat(parts[1].replace(/[^\d.]/g, ""));
      const suffix = parts[1].replace(/[\d.]/g, "");
      return (min + Math.random() * (max - min)).toFixed(1) + suffix;
    }
    return range;
  }

  // ══════════════════════════════════════════════════════════
  //  LAYER CONTROL PANEL
  // ══════════════════════════════════════════════════════════

  function buildLayerControlPanel() {
    const panel = document.getElementById("map-layer-panel");
    if (!panel) return;

    const layerDefs = [
      { key: "floodZones", label: "🌊 Flood Zones", color: "#3b82f6" },
      { key: "fireAlerts", label: "🔥 Fire Alerts", color: "#ef4444" },
      { key: "evacuationRoutes", label: "🛣️ Evacuation Routes", color: "#10b981" },
      { key: "sensorMarkers", label: "📡 Sensor Stations", color: "#6366f1" },
      { key: "weatherAlerts", label: "⛈️ Weather Alerts", color: "#7c3aed" },
      { key: "seismicZones", label: "🪨 Seismic Zones", color: "#ea580c" },
      { key: "rescueTeams", label: "🦺 Rescue Teams", color: "#059669" },
    ];

    panel.innerHTML = layerDefs.map(d => `
      <label style="display:flex; align-items:center; gap:0.5rem; cursor:pointer; padding:0.3rem 0; font-size:0.78rem; user-select:none;">
        <input type="checkbox" id="layer-toggle-${d.key}" checked
          style="accent-color:${d.color}; width:15px; height:15px; cursor:pointer;"
          onchange="MapModule.toggleLayer('${d.key}', this.checked)"
        />
        <span>${d.label}</span>
      </label>
    `).join("");
  }

  // ══════════════════════════════════════════════════════════
  //  PUBLIC API
  // ══════════════════════════════════════════════════════════

  function toggleLayer(key, visible) {
    if (!map || !layers[key]) return;
    layerState[key] = visible;
    if (visible) {
      map.addLayer(layers[key]);
    } else {
      map.removeLayer(layers[key]);
    }
  }

  function toggleHeatmap() {
    // Toggle fire alerts as a proxy heatmap visual
    const key = "fireAlerts";
    const newState = !layerState[key];
    toggleLayer(key, newState);
    const checkbox = document.getElementById(`layer-toggle-${key}`);
    if (checkbox) checkbox.checked = newState;
    layerState[key] = newState;
  }

  function flyToZone(lat, lng, zoom = 8) {
    if (map) map.flyTo([lat, lng], zoom, { duration: 1.5 });
  }

  function resetView() {
    if (map) map.flyTo([CONFIG.DEFAULT_LAT, CONFIG.DEFAULT_LNG], CONFIG.DEFAULT_ZOOM, { duration: 1.5 });
  }

  // ══════════════════════════════════════════════════════════
  //  GEO-ALERT: User Location Marker
  // ══════════════════════════════════════════════════════════

  let userMarker = null;

  function addUserMarker(lat, lng, locationName) {
    if (!map) {
      // If map not yet initialized, queue the marker
      setTimeout(() => addUserMarker(lat, lng, locationName), 1000);
      return;
    }

    // Remove old marker
    if (userMarker) map.removeLayer(userMarker);

    const userIcon = L.divIcon({
      className: '',
      html: `
        <div style="position:relative; width:46px; height:46px;">
          <div style="
            position:absolute; inset:-10px; border-radius:50%;
            background:rgba(37,99,235,0.15);
            animation: userPulseOuter 2s ease infinite;
          "></div>
          <div style="
            position:absolute; inset:-4px; border-radius:50%;
            background:rgba(37,99,235,0.25);
            animation: userPulseInner 2s ease infinite 0.3s;
          "></div>
          <div style="
            width:46px; height:46px; border-radius:50%;
            background:linear-gradient(135deg,#2563eb,#4f46e5);
            display:flex; align-items:center; justify-content:center;
            font-size:1.2rem; box-shadow:0 4px 16px rgba(37,99,235,0.6);
            border:3px solid white;
          ">📍</div>
          <div style="
            position:absolute; bottom:-20px; left:50%; transform:translateX(-50%);
            background:white; border:1.5px solid #2563eb; border-radius:99px;
            padding:0.1rem 0.5rem; font-size:0.6rem; font-weight:700;
            color:#2563eb; white-space:nowrap;
            box-shadow: 0 2px 8px rgba(37,99,235,0.2);
          ">YOU</div>
        </div>
      `,
      iconSize: [46, 66],
      iconAnchor: [23, 46],
      popupAnchor: [0, -50],
    });

    userMarker = L.marker([lat, lng], { icon: userIcon, zIndexOffset: 2000 })
      .bindPopup(`
        <div style="font-family:Inter,sans-serif; min-width:180px; padding:0.25rem;">
          <div style="font-family:'Rajdhani',sans-serif; font-weight:700; font-size:1rem; margin-bottom:0.4rem; color:#2563eb;">📍 You Are Here</div>
          <div style="font-size:0.8rem; font-weight:600; margin-bottom:0.2rem;">${locationName}</div>
          <div style="font-size:0.7rem; color:#64748b;">${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E</div>
          <div style="margin-top:0.5rem; font-size:0.68rem; color:#2563eb; font-weight:600;">⚡ Receiving personalized alerts</div>
        </div>
      `, { maxWidth: 220 })
      .addTo(map);

    // Inject CSS for user marker animations
    if (!document.getElementById('user-marker-anim')) {
      const style = document.createElement('style');
      style.id = 'user-marker-anim';
      style.textContent = `
        @keyframes userPulseOuter {
          0%, 100% { transform: scale(1); opacity: 0.4; }
          50% { transform: scale(1.6); opacity: 0.1; }
        }
        @keyframes userPulseInner {
          0%, 100% { transform: scale(1); opacity: 0.5; }
          50% { transform: scale(1.3); opacity: 0.2; }
        }
      `;
      document.head.appendChild(style);
    }
  }

  function flyToUser() {
    if (map && userMarker) {
      map.flyTo(userMarker.getLatLng(), 10, { duration: 2 });
      userMarker.openPopup();
    }
  }

  // ══════════════════════════════════════════════════════════
  //  INIT
  // ══════════════════════════════════════════════════════════

  function init() {
    if (initialized) {
      if (map) map.invalidateSize();
      return;
    }

    const mapDiv = document.getElementById("osm-map");
    if (!mapDiv) return;

    // ── Create the Leaflet map ────────────────────────────
    map = L.map("osm-map", {
      center: [CONFIG.DEFAULT_LAT, CONFIG.DEFAULT_LNG],
      zoom: CONFIG.DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    // ── Tile Layer: OpenStreetMap ─────────────────────────
    const osmTile = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | PralayShield',
      maxZoom: 18,
      crossOrigin: true,
    });

    // ── Additional tile options ───────────────────────────
    const topoTile = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenTopoMap contributors",
      maxZoom: 17,
    });

    const satelliteTile = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "© Esri — Satellite imagery", maxZoom: 19 }
    );

    osmTile.addTo(map);

    // Zoom control (top-right)
    L.control.zoom({ position: "topright" }).addTo(map);

    // ── Build all overlay layers ──────────────────────────
    layers.floodZones       = buildFloodLayer();
    layers.fireAlerts       = buildFireLayer();
    layers.evacuationRoutes = buildEvacuationLayer();
    layers.sensorMarkers    = buildSensorLayer();
    layers.weatherAlerts    = buildWeatherLayer();
    layers.seismicZones     = buildSeismicLayer();
    layers.rescueTeams      = buildRescueLayer();

    // Add all layers to map
    Object.entries(layers).forEach(([key, layer]) => {
      if (layer && layerState[key]) map.addLayer(layer);
    });

    // ── Native Leaflet layer control ──────────────────────
    const baseMaps = { "🗺️ Street Map": osmTile, "🗻 Topographic": topoTile, "🛰️ Satellite": satelliteTile };
    const overlayMaps = {
      "🌊 Flood Zones": layers.floodZones,
      "🔥 Fire Alerts": layers.fireAlerts,
      "🛣️ Evacuation Routes": layers.evacuationRoutes,
      "📡 Sensor Stations": layers.sensorMarkers,
      "⛈️ Weather Alerts": layers.weatherAlerts,
      "🪨 Seismic Zones": layers.seismicZones,
      "🦺 Rescue Teams": layers.rescueTeams,
    };

    L.control.layers(baseMaps, overlayMaps, {
      position: "bottomright",
      collapsed: true,
    }).addTo(map);

    // ── Scale control ─────────────────────────────────────
    L.control.scale({ position: "bottomleft", metric: true, imperial: false }).addTo(map);

    // ── Map events ────────────────────────────────────────
    map.on("click", e => {
      // Show coordinates click info
      const popup = L.popup()
        .setLatLng(e.latlng)
        .setContent(`
          <div style="font-family:Inter,sans-serif; font-size:0.75rem;">
            <strong>📍 Location</strong><br/>
            Lat: ${e.latlng.lat.toFixed(4)}° N<br/>
            Lng: ${e.latlng.lng.toFixed(4)}° E
          </div>
        `)
        .openOn(map);
    });

    map.on("zoom", () => {
      const z = document.getElementById("map-zoom-display");
      if (z) z.textContent = `Zoom: ${map.getZoom()}`;
    });

    // ── Build custom layer panel ──────────────────────────
    buildLayerControlPanel();

    // ── Start live updates ────────────────────────────────
    startLiveUpdates();
    initialized = true;

    // Force proper size
    setTimeout(() => map.invalidateSize(), 200);

    // Inject CSS animations for markers
    injectAnimationCSS();
  }

  // ── Inject keyframe CSS ───────────────────────────────────
  function injectAnimationCSS() {
    if (document.getElementById("leaflet-custom-anim")) return;
    const style = document.createElement("style");
    style.id = "leaflet-custom-anim";
    style.textContent = `
      @keyframes sensorPulse {
        0%, 100% { transform: scale(1); opacity: 0.6; }
        50% { transform: scale(1.5); opacity: 0.15; }
      }
      @keyframes firePulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.08); }
      }
      @keyframes fireRing {
        0%, 100% { transform: scale(1); opacity: 0.4; }
        50% { transform: scale(1.3); opacity: 0.1; }
      }
      @keyframes moveMarker {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-4px); }
      }
      .leaflet-popup-content-wrapper {
        border-radius: 12px !important;
        box-shadow: 0 8px 32px rgba(0,0,0,0.12) !important;
        border: 1px solid rgba(148,163,184,0.2) !important;
      }
      .leaflet-popup-tip { display: none; }
      .leaflet-control-layers {
        border-radius: 12px !important;
        border: 1px solid rgba(148,163,184,0.2) !important;
        box-shadow: 0 4px 16px rgba(0,0,0,0.08) !important;
        font-family: 'Inter', sans-serif !important;
        font-size: 0.8rem !important;
      }
      .leaflet-control-zoom {
        border-radius: 10px !important;
        border: 1px solid rgba(148,163,184,0.2) !important;
        box-shadow: 0 2px 12px rgba(0,0,0,0.08) !important;
      }
      .leaflet-control-zoom a {
        border-radius: 8px !important;
        color: #2563eb !important;
        font-weight: 700 !important;
      }
      .leaflet-control-zoom a:hover { background: rgba(37,99,235,0.1) !important; }
      .leaflet-control-attribution {
        background: rgba(255,255,255,0.85) !important;
        backdrop-filter: blur(8px);
        border-radius: 6px !important;
        font-size: 0.65rem !important;
      }
      .flood-zone-circle { transition: fill-opacity 1s ease; }
    `;
    document.head.appendChild(style);
  }

  return {
    init,
    toggleLayer,
    toggleHeatmap,
    flyToZone,
    resetView,
    addUserMarker,
    flyToUser,
    FLOOD_ZONES,
    FIRE_ALERTS,
  };
})();
