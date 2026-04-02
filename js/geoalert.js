// ============================================================
// PralayShield — GeoAlert: Citizen Location-Aware Alert System
// On page load:
//   1. Asks browser for GPS coordinates (works on HTTP server)
//   2. Reverse-geocodes via Nominatim (OpenStreetMap, free, no key)
//   3. Stores district + state
//   4. Every alert is proximity-checked → only nearby alerts fire
//      a geo-toast to this user
// No Firebase, no backend required.
// ============================================================

const GeoAlert = (() => {
  // ── State ─────────────────────────────────────────────────
  let userLocation = null;   // { lat, lng, district, state, city, accuracy }
  let permissionGranted = false;
  let permissionDenied  = false;
  let initialized       = false;

  // ── Disaster Zone coordinates for each alert template ─────
  // Maps alert location strings to { lat, lng, radiusKm, state, district }
  const ZONE_MAP = {
    'Guwahati, Assam':      { lat: 26.1445, lng: 91.7362, radiusKm: 120, state: 'Assam',           district: 'Guwahati' },
    'Uttarakhand':           { lat: 30.0668, lng: 79.0193, radiusKm: 200, state: 'Uttarakhand',      district: null },
    'Puri, Odisha':          { lat: 19.8135, lng: 85.8312, radiusKm: 120, state: 'Odisha',           district: 'Puri' },
    'Chennai, Tamil Nadu':   { lat: 13.0827, lng: 80.2707, radiusKm: 80,  state: 'Tamil Nadu',       district: 'Chennai' },
    'New Delhi':             { lat: 28.6139, lng: 77.2090, radiusKm: 80,  state: 'Delhi',            district: 'New Delhi' },
    'Bhopal, MP':            { lat: 23.2599, lng: 77.4126, radiusKm: 80,  state: 'Madhya Pradesh',   district: 'Bhopal' },
    'Mumbai, Maharashtra':   { lat: 19.0760, lng: 72.8777, radiusKm: 80,  state: 'Maharashtra',      district: 'Mumbai' },
    'Port Blair, A&N':       { lat: 11.6234, lng: 92.7265, radiusKm: 100, state: 'Andaman and Nicobar Islands', district: 'South Andaman' },
    'Barmer, Rajasthan':     { lat: 25.7450, lng: 71.3921, radiusKm: 100, state: 'Rajasthan',        district: 'Barmer' },
    'Patna, Bihar':          { lat: 25.5941, lng: 85.1376, radiusKm: 80,  state: 'Bihar',            district: 'Patna' },
    'Thrissur, Kerala':      { lat: 10.5276, lng: 76.2144, radiusKm: 80,  state: 'Kerala',           district: 'Thrissur' },
    'Kullu, HP':             { lat: 31.9576, lng: 77.1095, radiusKm: 80,  state: 'Himachal Pradesh', district: 'Kullu' },
    // Generic state names from auto-alert templates
    'Assam':                 { lat: 26.2006, lng: 92.9376, radiusKm: 200, state: 'Assam',            district: null },
    'Himachal Pradesh':      { lat: 31.1048, lng: 77.1734, radiusKm: 200, state: 'Himachal Pradesh', district: null },
    'Kerala':                { lat: 10.8505, lng: 76.2711, radiusKm: 200, state: 'Kerala',           district: null },
    'Odisha':                { lat: 20.9517, lng: 85.0985, radiusKm: 200, state: 'Odisha',           district: null },
    'Rajasthan':             { lat: 27.0238, lng: 74.2179, radiusKm: 200, state: 'Rajasthan',        district: null },
    'Bihar':                 { lat: 25.0961, lng: 85.3131, radiusKm: 200, state: 'Bihar',            district: null },
    'Maharashtra':           { lat: 19.7515, lng: 75.7139, radiusKm: 200, state: 'Maharashtra',      district: null },
    'Tamil Nadu':            { lat: 11.1271, lng: 78.6569, radiusKm: 200, state: 'Tamil Nadu',       district: null },
    'West Bengal':           { lat: 22.9868, lng: 87.8550, radiusKm: 200, state: 'West Bengal',      district: null },
    'Madhya Pradesh':        { lat: 23.4732, lng: 77.9471, radiusKm: 200, state: 'Madhya Pradesh',   district: null },
    'Delhi':                 { lat: 28.6139, lng: 77.2090, radiusKm: 50,  state: 'Delhi',            district: null },
  };

  // ── Haversine distance (km) ────────────────────────────────
  function distanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // ── Reverse geocode via Nominatim ─────────────────────────
  async function reverseGeocode(lat, lng) {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`;
      const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
      if (!res.ok) throw new Error('Nominatim ' + res.status);
      const data = await res.json();
      const addr = data.address || {};
      return {
        district: addr.county || addr.city_district || addr.town || addr.village || addr.district || addr.suburb || null,
        city:     addr.city   || addr.town   || addr.village || null,
        state:    addr.state  || null,
        country:  addr.country || null,
        display:  data.display_name || null,
      };
    } catch (e) {
      console.warn('GeoAlert: Nominatim failed, coordinates only.', e.message);
      return { district: null, city: null, state: null, country: 'India', display: null };
    }
  }

  // ── Check if an alert is near the user ────────────────────
  // Returns true only when the alert's zone overlaps user's position.
  // No catch-all fallback — unknown zones return false (strict filtering).
  function isAlertNearUser(alert) {
    if (!userLocation) return false;

    const loc = (alert.location || '').trim();

    // Try exact key first
    let zone = ZONE_MAP[loc];

    // If not found, check if any zone key is contained in the alert location string
    if (!zone) {
      for (const [key, z] of Object.entries(ZONE_MAP)) {
        if (loc.toLowerCase().includes(key.toLowerCase()) ||
            key.toLowerCase().includes(loc.toLowerCase())) {
          zone = z;
          break;
        }
      }
    }

    if (!zone) return false; // Truly unknown location — no match

    // 1. Geo-radius match (most precise)
    if (zone.lat && zone.lng) {
      const dist = distanceKm(userLocation.lat, userLocation.lng, zone.lat, zone.lng);
      if (dist <= zone.radiusKm) return true;
    }

    // 2. State match
    if (zone.state && userLocation.state) {
      const zState = zone.state.toLowerCase();
      const uState = userLocation.state.toLowerCase();
      if (uState.includes(zState) || zState.includes(uState)) return true;
    }

    // 3. District match
    if (zone.district && userLocation.district) {
      const zDist = zone.district.toLowerCase();
      const uDist = userLocation.district.toLowerCase();
      if (uDist.includes(zDist) || zDist.includes(uDist)) return true;
    }

    return false;
  }

  // ── Get risk level of user's current location ─────────────
  function getUserZoneRisk() {
    if (!userLocation) return null;
    let closestRisk = null;
    let minDist = Infinity;
    for (const [locName, zone] of Object.entries(ZONE_MAP)) {
      if (!zone.lat) continue;
      const d = distanceKm(userLocation.lat, userLocation.lng, zone.lat, zone.lng);
      if (d < zone.radiusKm && d < minDist) {
        minDist = d;
        closestRisk = locName;
      }
    }
    return closestRisk;
  }

  // ── Render the geo permission banner ─────────────────────
  function renderPermissionBanner() {
    const container = document.getElementById('geo-permission-banner');
    if (!container) return;
    container.innerHTML = `
      <div class="geo-banner-inner">
        <div class="geo-banner-icon">📍</div>
        <div class="geo-banner-text">
          <strong>Enable Location Alerts</strong>
          <span>Get notified only about disasters in <em>your area</em> — not the whole country</span>
        </div>
        <button class="geo-banner-btn" id="geo-enable-btn" onclick="GeoAlert.requestPermission()">
          📡 Enable My Location
        </button>
        <button class="geo-banner-dismiss" onclick="GeoAlert.dismissBanner()" title="Dismiss">✕</button>
      </div>
    `;
    container.style.display = 'block';
  }

  // ── Show location detected card ───────────────────────────
  function showLocationCard() {
    const container = document.getElementById('geo-permission-banner');
    if (!container) return;
    const nearbyZone = getUserZoneRisk();
    const riskLabel = nearbyZone ? 'Active Threat Nearby' : 'No Immediate Threat';
    const riskColor = nearbyZone ? '#ef4444' : '#10b981';
    const riskIcon  = nearbyZone ? '🔴' : '🟢';
    const locationName = [userLocation.district, userLocation.state]
      .filter(Boolean).join(', ') || userLocation.city || 'Your Location';

    container.innerHTML = `
      <div class="geo-location-card">
        <div class="geo-location-pulse"></div>
        <div class="geo-location-inner">
          <div class="geo-location-icon">📍</div>
          <div class="geo-location-info">
            <div class="geo-location-label">Your Location Detected</div>
            <div class="geo-location-name">${locationName}</div>
            <div class="geo-location-coords">
              ${userLocation.lat.toFixed(4)}°N, ${userLocation.lng.toFixed(4)}°E
              • ±${Math.round(userLocation.accuracy || 0)}m
            </div>
          </div>
          <div class="geo-risk-badge" style="background:${riskColor}20; color:${riskColor}; border:1.5px solid ${riskColor}50;">
            ${riskIcon} ${riskLabel}
          </div>
        </div>
      </div>
    `;
    container.style.display = 'block';
  }

  // ── Show user location card in sidebar ────────────────────
  function updateSidebarLocationCard() {
    const card = document.getElementById('geo-sidebar-card');
    if (!card || !userLocation) return;
    const locationName = [userLocation.district, userLocation.state]
      .filter(Boolean).join(', ') || userLocation.city || 'Detected Location';
    const nearbyZone = getUserZoneRisk();
    const riskLevel = nearbyZone ? 'Active Threat' : 'All Clear';
    const riskColor = nearbyZone ? '#ef4444' : '#10b981';

    card.style.display = 'block';
    card.innerHTML = `
      <div style="font-family:'Rajdhani',sans-serif; font-weight:700; font-size:1rem; margin-bottom:0.75rem; display:flex; align-items:center; gap:0.5rem;">
        <span style="animation: geo-ping 1.5s ease infinite; display:inline-block;">📍</span> Your Location
      </div>
      <div style="font-size:0.95rem; font-weight:700; color:var(--text-primary); margin-bottom:0.2rem;">${locationName}</div>
      <div style="font-size:0.7rem; color:var(--text-muted); margin-bottom:0.75rem;">
        ${userLocation.lat.toFixed(3)}°N, ${userLocation.lng.toFixed(3)}°E
      </div>
      <div style="padding:0.4rem 0.75rem; border-radius:99px; font-size:0.72rem; font-weight:700;
                  background:${riskColor}15; color:${riskColor}; border:1px solid ${riskColor}40; text-align:center;">
        ${nearbyZone ? '🔴' : '🟢'} ${riskLevel}
      </div>
      <div style="font-size:0.68rem; color:var(--text-muted); margin-top:0.6rem; text-align:center;">
        Only showing alerts for your area
      </div>
    `;
  }

  // ── Add "📍 Near You" badge to alert element ──────────────
  function injectNearByBadge(alertEl) {
    if (!alertEl) return;
    const meta = alertEl.querySelector('.alert-meta');
    if (!meta || meta.querySelector('.geo-nearby-badge')) return;
    const badge = document.createElement('span');
    badge.className = 'geo-nearby-badge';
    badge.innerHTML = '📍 Near You';
    meta.insertBefore(badge, meta.firstChild);
    alertEl.style.boxShadow = '0 0 0 2px rgba(37,99,235,0.4)';
    setTimeout(() => { alertEl.style.boxShadow = ''; }, 2500);
  }

  // ── Show special geo-targeted toast ──────────────────────
  function showGeoToast(alert) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast geo-toast';
    toast.innerHTML = `
      <div class="toast-icon">📍</div>
      <div class="toast-body">
        <div class="toast-title" style="color:#2563eb;">Alert in Your Area!</div>
        <div class="toast-desc">${(alert.title || '').replace(/^[^\w]*/, '').substring(0, 60)}</div>
        <div style="font-size:0.65rem; color:#7c3aed; margin-top:0.2rem; font-weight:600;">📍 ${alert.location || 'Nearby'}</div>
      </div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
      }
    }, 6000);
  }

  // ── Show critical zone warning ─────────────────────────────
  function showCriticalZoneWarning(zoneName) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast geo-toast geo-toast-critical';
    toast.innerHTML = `
      <div class="toast-icon" style="font-size:1.4rem;">🚨</div>
      <div class="toast-body">
        <div class="toast-title" style="color:#ef4444; font-size:0.9rem;">⚠️ You Are in an Active Disaster Zone!</div>
        <div class="toast-desc" style="font-weight:600;">${zoneName} — Active threat near your location</div>
        <div style="font-size:0.65rem; color:#ef4444; margin-top:0.3rem;">Follow official evacuation guidelines • Call 112</div>
      </div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      if (toast.parentNode) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
      }
    }, 12000);
  }

  // ── Tag existing alert cards with 📍 Near You ─────────────
  function tagExistingAlerts() {
    const items = document.querySelectorAll('.alert-item[data-location]');
    items.forEach(item => {
      const loc = item.getAttribute('data-location');
      if (isAlertNearUser({ location: loc })) {
        injectNearByBadge(item);
      }
    });
  }

  // ── Apply geo-filtered location from coords ───────────────
  async function applyLocation(lat, lng, accuracy) {
    const geo = await reverseGeocode(lat, lng);
    userLocation = { lat, lng, accuracy: accuracy || 0, ...geo };
    permissionGranted = true;

    console.log('%c📍 GeoAlert: Location set', 'color:#2563eb;font-weight:bold;', userLocation);

    // Update all UI
    showLocationCard();
    updateSidebarLocationCard();
    tagExistingAlerts();

    // Add user marker on map
    if (typeof MapModule !== 'undefined' && MapModule.addUserMarker) {
      MapModule.addUserMarker(lat, lng, userLocation.district || userLocation.city || 'Your Location');
    }

    // Check for immediate risk
    const nearbyZone = getUserZoneRisk();
    if (nearbyZone) {
      setTimeout(() => showCriticalZoneWarning(nearbyZone), 800);
    } else {
      setTimeout(() => {
        if (typeof Alerts !== 'undefined') {
          Alerts.showToast(
            'success',
            '📍 Location Alerts Active',
            `Only showing alerts near ${userLocation.district || userLocation.city || 'your location'}`
          );
        }
      }, 800);
    }
  }

  // ── Request GPS permission ─────────────────────────────────
  async function requestPermission() {
    const btn = document.getElementById('geo-enable-btn');
    if (btn) { btn.textContent = '⏳ Detecting...'; btn.disabled = true; }

    if (!navigator.geolocation) {
      showFallback('Geolocation not supported by your browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await applyLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      (err) => {
        permissionDenied = true;
        const msgs = {
          1: 'Location permission denied. Showing all India alerts.',
          2: 'Location unavailable. Showing all India alerts.',
          3: 'Location timed out. Showing all India alerts.',
        };
        showFallback(msgs[err.code] || 'Location error. Showing all India alerts.');
        console.warn('GeoAlert error:', err.code, err.message);
      },
      { timeout: 10000, enableHighAccuracy: false, maximumAge: 600000 }
    );
  }

  // ── Manual state-based location setter ────────────────────
  function setManualState(state) {
    if (!state) return;
    // Find zone center for the selected state
    let lat = 20.5937, lng = 78.9629; // India center default
    for (const zone of Object.values(ZONE_MAP)) {
      if (zone.state && zone.state.toLowerCase() === state.toLowerCase() && zone.lat) {
        lat = zone.lat; lng = zone.lng; break;
      }
    }
    userLocation = { lat, lng, accuracy: 50000, district: null, city: state, state, country: 'India', display: state };
    permissionGranted = true;
    console.log('%c📍 GeoAlert: Manual state set', 'color:#7c3aed;font-weight:bold;', state);
    showLocationCard();
    updateSidebarLocationCard();
    tagExistingAlerts();
    if (typeof MapModule !== 'undefined' && MapModule.addUserMarker) {
      MapModule.addUserMarker(lat, lng, state);
    }
    const nearbyZone = getUserZoneRisk();
    if (nearbyZone) {
      setTimeout(() => showCriticalZoneWarning(nearbyZone), 600);
    } else {
      setTimeout(() => {
        if (typeof Alerts !== 'undefined') {
          Alerts.showToast('success', '📍 Location Set', `Showing alerts for ${state}`);
        }
      }, 600);
    }
  }

  // ── Fallback banner with manual selector ──────────────────
  function showFallback(message) {
    const container = document.getElementById('geo-permission-banner');
    if (!container) return;
    const states = [
      'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Delhi',
      'Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala',
      'Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland',
      'Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura',
      'Uttar Pradesh','Uttarakhand','West Bengal',
      'Andaman and Nicobar Islands','Chandigarh','Jammu and Kashmir','Ladakh',
    ];
    const opts = states.map(s => `<option value="${s}">${s}</option>`).join('');
    container.innerHTML = `
      <div class="geo-banner-inner geo-banner-denied" style="flex-wrap:wrap; gap:0.75rem;">
        <div class="geo-banner-icon">📡</div>
        <div class="geo-banner-text" style="min-width:160px;">
          <strong>GPS Unavailable</strong>
          <span>Select your state to get local alerts</span>
        </div>
        <div style="display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
          <select id="geo-state-select" style="padding:0.45rem 0.75rem; border:1.5px solid rgba(37,99,235,0.3); border-radius:8px; font-size:0.8rem; background:white; color:#0f172a; outline:none; cursor:pointer;">
            <option value="">— Select State —</option>
            ${opts}
          </select>
          <button class="geo-banner-btn" onclick="GeoAlert.setManualState(document.getElementById('geo-state-select').value)" style="padding:0.45rem 0.9rem;">
            📍 Set Location
          </button>
          <button class="geo-banner-btn" onclick="GeoAlert.requestPermission()" style="padding:0.45rem 0.9rem; background:linear-gradient(135deg,#7c3aed,#4f46e5);">
            🔄 Retry GPS
          </button>
        </div>
        <button class="geo-banner-dismiss" onclick="GeoAlert.dismissBanner()" title="Dismiss">✕</button>
      </div>
    `;
    container.style.display = 'block';
  }

  // ── Dismiss banner ─────────────────────────────────────────
  function dismissBanner() {
    const container = document.getElementById('geo-permission-banner');
    if (container) {
      container.style.opacity = '0';
      container.style.transform = 'translateY(-10px)';
      container.style.transition = 'all 0.3s ease';
      setTimeout(() => { container.style.display = 'none'; }, 300);
    }
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    if (initialized) return;
    initialized = true;

    setTimeout(() => {
      renderPermissionBanner();

      // Auto-request if previously granted
      if (navigator.permissions) {
        navigator.permissions.query({ name: 'geolocation' })
          .then(result => {
            if (result.state === 'granted') requestPermission();
          })
          .catch(() => {});
      }
    }, 1500);
  }

  // ── Public API ────────────────────────────────────────────
  return {
    init,
    requestPermission,
    setManualState,
    dismissBanner,
    isAlertNearUser,
    showGeoToast,
    injectNearByBadge,
    get userLocation() { return userLocation; },
    get isActive()     { return permissionGranted && !!userLocation; },
  };
})();
