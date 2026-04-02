// ============================================================
// PralayShield — Firebase Realtime Database Module
// Handles all real-time data sync: sensors, alerts, broadcasts
// Falls back to local simulation when Firebase is not configured
// ============================================================

const FirebaseDB = (() => {
  let db = null;
  let isConnected = false;
  const listeners = {};

  // ── Firebase Database paths ────────────────────────────────
  const PATHS = {
    sensors:    'pralayshield/sensors',
    alerts:     'pralayshield/alerts',
    broadcasts: 'pralayshield/broadcasts',
    kpis:       'pralayshield/kpis',
    status:     'pralayshield/system_status',
  };

  // ── Initialize Firebase ───────────────────────────────────
  async function init() {
    if (!CONFIG.FIREBASE_ENABLED) {
      console.info('🔶 Firebase disabled — using local simulation. Set FIREBASE_ENABLED: true in config.js to enable.');
      updateStatusBadge(false);
      return false;
    }

    const cfg = CONFIG.FIREBASE;
    if (!cfg || cfg.apiKey === 'YOUR_FIREBASE_API_KEY') {
      console.warn('⚠️ Firebase config missing. Fill in config.js → FIREBASE block.');
      updateStatusBadge(false);
      return false;
    }

    try {
      await loadFirebaseSDK();

      firebase.initializeApp(cfg);
      db = firebase.database();

      // Test connection
      await db.ref('.info/connected').once('value');
      isConnected = true;
      updateStatusBadge(true);
      await seedInitialData();
      startRealtimeListeners();
      console.log('%c🔥 Firebase Connected — Real-time sync active', 'color:#f97316;font-weight:bold;font-size:1rem;');
      return true;
    } catch (e) {
      console.error('Firebase init error:', e.message);
      updateStatusBadge(false);
      return false;
    }
  }

  // ── Lazy-load Firebase SDK ─────────────────────────────────
  function loadFirebaseSDK() {
    return new Promise((resolve, reject) => {
      if (window.firebase) { resolve(); return; }
      const scripts = [
        'https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js',
        'https://www.gstatic.com/firebasejs/9.22.1/firebase-database-compat.js',
      ];
      let loaded = 0;
      scripts.forEach(src => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => { if (++loaded === scripts.length) resolve(); };
        s.onerror = reject;
        document.head.appendChild(s);
      });
    });
  }

  // ── Seed initial data if database is empty ─────────────────
  async function seedInitialData() {
    if (!db) return;
    const snap = await db.ref(PATHS.sensors).once('value');
    if (snap.exists()) return; // Already seeded

    const seedSensors = {
      temp:    { name: 'Temperature',      location: 'Mumbai Central',     value: 34.2, unit: '°C',        status: 'safe',     icon: '🌡️', min: 20, max: 50, warn: 38, crit: 44 },
      smoke:   { name: 'Smoke Density',    location: 'Delhi Industrial',   value: 145,  unit: 'PPM',       status: 'safe',     icon: '💨', min: 0, max: 500, warn: 200, crit: 350 },
      gas:     { name: 'Gas Leakage',      location: 'Chennai Port',       value: 112,  unit: 'PPM',       status: 'safe',     icon: '⚗️', min: 0, max: 1000, warn: 400, crit: 700 },
      seismic: { name: 'Seismic Activity', location: 'Himalayan Belt',     value: 2.1,  unit: 'Richter',   status: 'safe',     icon: '🪨', min: 0, max: 9, warn: 4.5, crit: 6.0 },
      motion:  { name: 'Motion Detection', location: 'Coastline Kerala',   value: 12,   unit: 'Events/min',status: 'safe',     icon: '🔍', min: 0, max: 100, warn: 30, crit: 70 },
      flood:   { name: 'Flood Water Level',location: 'Assam Brahmaputra', value: 6.8,  unit: 'meters',    status: 'warning',  icon: '🌊', min: 0, max: 15, warn: 7, crit: 11 },
    };

    const seedKPIs = {
      activeAlerts: 12,
      zonesMonitored: 247,
      respondersDeployed: 89,
      populationAtRisk: '1.4M',
    };

    const seedStatus = {
      online: true,
      lastUpdate: Date.now(),
      version: '2.0',
    };

    await Promise.all([
      db.ref(PATHS.sensors).set(seedSensors),
      db.ref(PATHS.kpis).set(seedKPIs),
      db.ref(PATHS.status).set(seedStatus),
    ]);
    console.log('🌱 Firebase seed data written');
  }

  // ── Real-time listeners ────────────────────────────────────
  function startRealtimeListeners() {
    if (!db) return;

    // Listen for sensor changes → update dashboard UI
    db.ref(PATHS.sensors).on('value', snap => {
      const data = snap.val();
      if (!data) return;
      Object.entries(data).forEach(([id, sensor]) => {
        updateSensorUI(id, sensor);
      });
      if (listeners.onSensors) listeners.onSensors(data);
    });

    // Listen for new alerts → push to alert feed
    db.ref(PATHS.alerts).limitToLast(20).on('child_added', snap => {
      const alert = snap.val();
      if (alert && listeners.onAlert) {
        listeners.onAlert(alert);
      }
    });

    // Listen for KPI changes
    db.ref(PATHS.kpis).on('value', snap => {
      const data = snap.val();
      if (data && listeners.onKPIs) listeners.onKPIs(data);
    });

    // Online/offline connection state
    db.ref('.info/connected').on('value', snap => {
      isConnected = snap.val() === true;
      updateStatusBadge(isConnected);
    });
  }

  // ── Update sensor DOM directly ─────────────────────────────
  function updateSensorUI(id, sensor) {
    const valEl   = document.getElementById(`sv-${id}`);
    const gaugeEl = document.getElementById(`sg-${id}`);
    const cardEl  = document.getElementById(`sensor-${id}`);
    if (!valEl) return;

    const displayVal = id === 'seismic' ? Number(sensor.value).toFixed(1) : Math.round(sensor.value);
    const pct = ((sensor.value - sensor.min) / (sensor.max - sensor.min)) * 100;
    const status = sensor.value >= sensor.crit ? 'critical' : sensor.value >= sensor.warn ? 'warning' : 'safe';

    valEl.textContent = displayVal;
    valEl.style.animation = 'number-pop 0.3s ease';
    setTimeout(() => { if (valEl) valEl.style.animation = ''; }, 300);

    if (gaugeEl) gaugeEl.style.width = `${Math.min(100, pct)}%`;
    if (cardEl) cardEl.className = `sensor-card alert-${status}`;
  }

  // ── Write sensor reading to Firebase ─────────────────────
  async function writeSensor(id, value, extraFields = {}) {
    if (!db || !isConnected) return;
    try {
      await db.ref(`${PATHS.sensors}/${id}`).update({
        value,
        lastUpdate: Date.now(),
        ...extraFields,
      });
    } catch (e) { /* silent fail */ }
  }

  // ── Push alert to Firebase ─────────────────────────────────
  async function pushAlert(alert) {
    if (!db || !isConnected) return null;
    try {
      const ref = await db.ref(PATHS.alerts).push({
        ...alert,
        timestamp: Date.now(),
        id: Date.now().toString(),
      });
      return ref.key;
    } catch (e) { return null; }
  }

  // ── Log broadcast to Firebase ──────────────────────────────
  async function logBroadcast(broadcast) {
    if (!db || !isConnected) return null;
    try {
      const ref = await db.ref(PATHS.broadcasts).push({
        ...broadcast,
        timestamp: Date.now(),
      });
      return ref.key;
    } catch (e) { return null; }
  }

  // ── Read recent broadcasts from Firebase ──────────────────
  async function getRecentBroadcasts(limit = 10) {
    if (!db || !isConnected) return [];
    try {
      const snap = await db.ref(PATHS.broadcasts).limitToLast(limit).once('value');
      const data = snap.val() || {};
      return Object.entries(data)
        .map(([key, val]) => ({ key, ...val }))
        .sort((a, b) => b.timestamp - a.timestamp);
    } catch (e) { return []; }
  }

  // ── Update KPI in Firebase ────────────────────────────────
  async function updateKPI(field, value) {
    if (!db || !isConnected) return;
    try {
      await db.ref(`${PATHS.kpis}/${field}`).set(value);
    } catch (e) { /* silent */ }
  }

  // ── Update system status in Firebase ────────────────────────
  async function updateSystemStatus(fields) {
    if (!db || !isConnected) return;
    try {
      await db.ref(PATHS.status).update({ ...fields, lastSeen: Date.now() });
    } catch (e) { /* silent */ }
  }

  // ── Log AI analysis result in Firebase ─────────────────────
  async function logAnalysis(data) {
    if (!db || !isConnected) return null;
    try {
      const ref = await db.ref('pralayshield/analysis').push({
        ...data,
        timestamp: Date.now(),
      });
      return ref.key;
    } catch (e) { return null; }
  }

  // ── Register listeners from other modules ─────────────────
  function on(event, callback) {
    listeners[event] = callback;
  }

  // ── Status badge in navbar ────────────────────────────────
  function updateStatusBadge(connected) {
    const badge = document.getElementById('firebase-status');
    if (!badge) return;
    if (connected) {
      badge.style.color = '#10b981';
      badge.style.borderColor = 'rgba(16,185,129,0.3)';
      badge.style.background = 'rgba(16,185,129,0.08)';
      badge.innerHTML = '<span>🔥</span><span>Firebase Live</span>';
    } else {
      badge.style.color = '#94a3b8';
      badge.style.borderColor = 'rgba(148,163,184,0.2)';
      badge.style.background = 'rgba(148,163,184,0.05)';
      badge.innerHTML = '<span>📡</span><span>Local Mode</span>';
    }
  }

  return {
    init,
    writeSensor,
    pushAlert,
    logBroadcast,
    logAnalysis,
    getRecentBroadcasts,
    updateKPI,
    updateSystemStatus,
    on,
    get connected() { return isConnected; },
  };
})();
