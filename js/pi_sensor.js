// ============================================================
// PralayShield — Raspberry Pi Sensor Bridge
// Polls live sensor data from Pi at 192.168.137.146
// Endpoint: http://192.168.137.146:5000/sensors  (JSON)
// Falls back gracefully to simulated values if Pi is offline
// ============================================================

const PiSensor = (() => {

  // ── Configuration ─────────────────────────────────────────
  const PI_HOST    = CONFIG.PI_HOST || 'http://192.168.137.146:5000';
  const POLL_MS    = CONFIG.PI_POLL_INTERVAL || 3000;   // 3 seconds
  const TIMEOUT_MS = 2500;

  // ── State ─────────────────────────────────────────────────
  let isOnline   = false;
  let lastData   = null;
  let pollTimer  = null;
  let failCount  = 0;
  const MAX_FAIL = 3;

  // ── Sensor field mapping: Pi JSON key → dashboard sensor id
  // The Pi Flask server returns these keys (customize as needed)
  // {
  //   "temperature": 34.5,
  //   "smoke":       180,
  //   "gas":         220,
  //   "motion":      1,          // 0 or 1
  //   "flood":       6.4,
  //   "seismic":     0.0,        // optional
  //   "humidity":    72,
  //   "pressure":    1013,
  //   "timestamp":   1711234567
  // }
  const FIELD_MAP = {
    temperature: 'temp',
    smoke:       'smoke',
    gas:         'gas',
    motion:      'motion',
    flood:       'flood',
    seismic:     'seismic',
  };

  // ── Fetch one reading from Pi ─────────────────────────────
  async function fetchPiData() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch(`${PI_HOST}/sensors`, {
        signal: controller.signal,
        cache:  'no-store',
        headers: { 'Accept': 'application/json' },
      });
      clearTimeout(timeout);

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      lastData  = data;
      failCount = 0;

      if (!isOnline) {
        isOnline = true;
        setStatusBadge(true, data);
        console.log('%c🍓 Raspberry Pi ONLINE — Live sensor feed active', 'color:#10b981;font-weight:bold;font-size:1rem;');
        Alerts.showToast('success', '🍓 Pi Connected', `Live sensor data streaming from ${PI_HOST}`);
      }

      applyToDashboard(data);
      return data;

    } catch (e) {
      clearTimeout(timeout);
      failCount++;

      if (isOnline && failCount >= MAX_FAIL) {
        isOnline = false;
        setStatusBadge(false);
        console.warn(`⚠️ Pi offline after ${MAX_FAIL} failures:`, e.message);
        Alerts.showToast('medium', '⚠️ Pi Disconnected', 'Reverting to simulated sensor values');
      } else if (!isOnline && failCount === 1) {
        // First failure while already offline — quiet
        setStatusBadge(false);
      }
      return null;
    }
  }

  // ── Push Pi values → dashboard sensor cards ───────────────
  function applyToDashboard(data) {
    Object.entries(FIELD_MAP).forEach(([piKey, sensorId]) => {
      const raw = data[piKey];
      if (raw === undefined || raw === null) return;

      // Motion sensor: Pi gives 0/1, convert to events/min style (0–100)
      const value = (piKey === 'motion') ? (raw ? 45 + Math.random() * 20 : 5 + Math.random() * 8) : Number(raw);

      // ── Update sensor card DOM directly ──────────────────
      const valEl   = document.getElementById(`sv-${sensorId}`);
      const gaugeEl = document.getElementById(`sg-${sensorId}`);
      const cardEl  = document.getElementById(`sensor-${sensorId}`);

      if (!valEl) return;

      // Find sensor definition for thresholds
      const sensors = (typeof Dashboard !== 'undefined') ? Dashboard.getSensors() : [];
      const sdef = sensors.find(s => s.id === sensorId);
      const displayVal = sensorId === 'seismic' ? value.toFixed(1) : Math.round(value);

      valEl.textContent = displayVal;
      valEl.style.animation = 'number-pop 0.3s ease';
      setTimeout(() => { if (valEl) valEl.style.animation = ''; }, 300);

      if (sdef) {
        const pct    = Math.min(100, ((value - sdef.min) / (sdef.max - sdef.min)) * 100);
        const status = value >= sdef.thresholds.critical ? 'critical'
                     : value >= sdef.thresholds.warning  ? 'warning' : 'safe';

        if (gaugeEl) gaugeEl.style.width = `${pct}%`;
        if (cardEl)  cardEl.className    = `sensor-card alert-${status}`;

        // Trigger alert on critical Pi reading
        if (status === 'critical') {
          const alert = {
            type:     'critical',
            title:    `🍓 Pi CRITICAL: ${sdef.name} Spike`,
            desc:     `Live Pi reading: ${displayVal} ${sdef.unit} at ${sdef.location} — exceeds ${sdef.thresholds.critical} threshold`,
            icon:     sdef.icon,
            location: sdef.location + ' (Pi Node)',
            tag:      sdef.name,
            source:   'RaspberryPi',
            realData: true,
          };
          Alerts.addAlert(alert);
          if (typeof FirebaseDB !== 'undefined') FirebaseDB.pushAlert(alert);
        }

        // Push to Firebase
        if (typeof FirebaseDB !== 'undefined') {
          FirebaseDB.writeSensor(sensorId, value, { source: 'RaspberryPi', piHost: PI_HOST });
        }
      }
    });

    // Update the Pi status badge with live readings
    setStatusBadge(true, data);
  }

  // ── Navbar Status Badge ───────────────────────────────────
  function setStatusBadge(online, data = null) {
    const badge = document.getElementById('pi-status-badge');
    if (!badge) return;

    if (online && data) {
      const temp = data.temperature !== undefined ? `${Number(data.temperature).toFixed(1)}°C` : '';
      const hum  = data.humidity    !== undefined ? ` | 💧${data.humidity}%` : '';
      badge.style.color       = '#10b981';
      badge.style.borderColor = 'rgba(16,185,129,0.35)';
      badge.style.background  = 'rgba(16,185,129,0.09)';
      badge.innerHTML = `<span>🍓</span><span>Pi Live${temp ? ' · ' + temp : ''}${hum}</span>`;
    } else {
      badge.style.color       = '#f59e0b';
      badge.style.borderColor = 'rgba(245,158,11,0.25)';
      badge.style.background  = 'rgba(245,158,11,0.06)';
      badge.innerHTML = `<span>🍓</span><span>Pi Offline</span>`;
    }
  }

  // ── Start polling ─────────────────────────────────────────
  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    fetchPiData(); // immediate first fetch
    pollTimer = setInterval(fetchPiData, POLL_MS);
    console.log(`🍓 PiSensor: polling ${PI_HOST}/sensors every ${POLL_MS}ms`);
  }

  // ── Stop polling ──────────────────────────────────────────
  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  // ── Manual refresh ────────────────────────────────────────
  async function refresh() {
    return fetchPiData();
  }

  // ── Public API ────────────────────────────────────────────
  return {
    startPolling,
    stopPolling,
    refresh,
    get isOnline() { return isOnline; },
    get lastData() { return lastData; },
  };
})();
