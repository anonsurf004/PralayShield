// ============================================================
// PralayShield — Real-Time Open-Source Data Fetcher
// Sources: USGS Earthquake · OpenAQ Air Quality · ReliefWeb
//          OpenWeatherMap (weather/flood) · NASA FIRMS (fire)
// All APIs are free, public, and CORS-enabled
// ============================================================

const RealData = (() => {

  // ── State ─────────────────────────────────────────────────
  const state = {
    seismic:    [],   // USGS earthquake events
    airQuality: {},   // OpenAQ PM2.5 per city
    weather:    {},   // OpenWeatherMap per city
    disasters:  [],   // ReliefWeb active events
    floods:     [],   // Derived from OpenWeatherMap rain
    lastFetch:  null,
    fetchCount: 0,
  };

  // ── USGS Earthquake Feed (India bounding box) ─────────────
  // Free, public, CORS-enabled
  async function fetchSeismicData() {
    try {
      const params = new URLSearchParams({
        format:       'geojson',
        minlatitude:  8,   maxlatitude:  37,
        minlongitude: 68,  maxlongitude: 97,
        minmagnitude: 2.0,
        limit:        25,
        orderby:      'time',
      });
      const res = await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?${params}`);
      if (!res.ok) throw new Error(`USGS ${res.status}`);
      const data = await res.json();

      state.seismic = (data.features || []).map(f => ({
        magnitude: f.properties.mag,
        place:     f.properties.place || 'Unknown region',
        time:      f.properties.time,
        lat:       f.geometry.coordinates[1],
        lng:       f.geometry.coordinates[0],
        depth:     f.geometry.coordinates[2],
        type:      f.properties.type || 'earthquake',
        url:       f.properties.url,
      }));

      // Push live to Firebase
      if (state.seismic.length) {
        FirebaseDB.writeSensor('seismic', state.seismic[0].magnitude, {
          place: state.seismic[0].place,
          depth: state.seismic[0].depth,
          source: 'USGS',
        });
      }

      console.log(`📡 USGS: ${state.seismic.length} seismic events loaded`);
      return state.seismic;
    } catch (e) {
      console.warn('USGS fetch failed:', e.message);
      return state.seismic; // return last known
    }
  }

  // ── OpenAQ Air Quality (India cities, PM2.5 + CO) ─────────
  // Free API, no key required for basic use
  async function fetchAirQuality() {
    const CITIES = [
      { name: 'Delhi',     id: 'Delhi' },
      { name: 'Mumbai',    id: 'Mumbai' },
      { name: 'Kolkata',   id: 'Kolkata' },
      { name: 'Chennai',   id: 'Chennai' },
      { name: 'Hyderabad', id: 'Hyderabad' },
      { name: 'Bengaluru', id: 'Bengaluru' },
    ];

    const results = {};
    let totalPM25 = 0, count = 0;

    for (const city of CITIES) {
      try {
        const pm25Url = `https://api.openaq.org/v2/measurements?country=IN&city=${encodeURIComponent(city.id)}&parameter=pm25&limit=1&sort=desc&order_by=datetime`;
        const [pm25Res] = await Promise.all([
          fetch(pm25Url, { headers: { 'Accept': 'application/json' } }),
        ]);

        const pm25Data = pm25Res.ok ? await pm25Res.json() : { results: [] };

        const pm25Val = pm25Data.results?.[0]?.value;
        if (pm25Val !== undefined) {
          const aqi = pm25ToAQI(pm25Val);
          results[city.name] = {
            pm25:    +pm25Val.toFixed(1),
            aqi,
            aqiLevel: aqiLevel(aqi),
            time:    pm25Data.results[0].date?.utc,
            source:  'OpenAQ',
          };
          totalPM25 += pm25Val;
          count++;
        }
        // Rate-limit requests
        await new Promise(r => setTimeout(r, 250));
      } catch (e) { /* skip city */ }
    }

    if (count > 0) {
      state.airQuality = results;
      const avgPM25 = totalPM25 / count;
      // Write smoke/gas proxies to Firebase
      FirebaseDB.writeSensor('smoke', Math.round(avgPM25 * 0.85), { source: 'OpenAQ-PM2.5' });
      FirebaseDB.writeSensor('gas',   Math.round(avgPM25 * 0.40), { source: 'OpenAQ-CO-proxy' });
      console.log(`💨 OpenAQ: ${count} cities loaded`);
    }

    return state.airQuality;
  }

  // ── OpenWeatherMap — all cities (temp, rain, wind) ────────
  async function fetchWeatherAllCities() {
    const weather = {};
    let maxRain = 0;

    for (const city of CONFIG.WEATHER_CITIES) {
      try {
        const data = await API.fetchWeather(city.lat, city.lon);
        weather[city.name] = { ...data, name: city.name };

        const rain = data.rain1h || 0;
        if (rain > maxRain) maxRain = rain;

        // Write temp to Firebase
        FirebaseDB.writeSensor('temp', data.temp, {
          city: city.name,
          humidity: data.humidity,
          source: 'OpenWeatherMap',
        });
      } catch (e) { /* skip */ }
      await new Promise(r => setTimeout(r, 150));
    }

    state.weather = weather;

    // Derive flood risk from rainfall + humidity
    const floodProxy = Math.min(15, maxRain * 2.1);
    FirebaseDB.writeSensor('flood', +floodProxy.toFixed(2), { source: 'OWM-rain-derived' });
    FirebaseDB.writeSensor('motion', Math.round(Object.values(weather).reduce((a, c) => a + (c.windSpeed || 0), 0) / 6 * 0.6), { source: 'OWM-wind-derived' });

    console.log(`🌤️ OpenWeatherMap: ${Object.keys(weather).length} cities loaded`);
    return state.weather;
  }

  // ── ReliefWeb — Active India disasters ────────────────────
  // Free, CORS-enabled, official UN data
  async function fetchDisasterAlerts() {
    try {
      const body = {
        appname: 'pralayshield',
        preset: 'latest',
        fields: { include: ['name', 'date', 'type', 'status', 'url'] },
        filter: {
          operator: 'AND',
          conditions: [
            { field: 'primary_country.name', value: 'India' },
          ],
        },
        limit: 15,
        sort: ['date.created:desc'],
      };

      const res = await fetch('https://api.reliefweb.int/v1/disasters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) throw new Error(`ReliefWeb ${res.status}`);
      const data = await res.json();

      state.disasters = (data.data || []).map(d => ({
        id:     d.id,
        name:   d.fields.name,
        type:   d.fields.type?.[0]?.name || 'Disaster',
        status: d.fields.status,
        date:   d.fields.date?.created,
        url:    d.fields.url,
      }));

      // Push real disaster events as alerts
      state.disasters.slice(0, 5).forEach(d => {
        const alert = {
          type:     d.status === 'alert' ? 'critical' : 'high',
          title:    d.name,
          desc:     `Type: ${d.type} | Status: ${d.status} | Source: ReliefWeb/UN`,
          icon:     disasterIcon(d.type),
          location: 'India',
          tag:      d.type,
          source:   'ReliefWeb',
          realData: true,
        };
        Alerts.injectRealAlert(alert);
        FirebaseDB.pushAlert(alert);
      });

      console.log(`🌐 ReliefWeb: ${state.disasters.length} disaster events loaded`);
      return state.disasters;
    } catch (e) {
      console.warn('ReliefWeb fetch failed:', e.message);
      // Fallback: derive alerts from USGS seismic data
      deriveAlertsFromSeismic();
      return state.disasters;
    }
  }

  // ── Derive alerts from real USGS seismic data ─────────────
  function deriveAlertsFromSeismic() {
    const significant = state.seismic.filter(q => q.magnitude >= 4.0);
    significant.slice(0, 3).forEach(q => {
      const alert = {
        type:     q.magnitude >= 5.5 ? 'critical' : q.magnitude >= 4.5 ? 'high' : 'medium',
        title:    `🪨 M${q.magnitude.toFixed(1)} Earthquake — ${q.place}`,
        desc:     `Depth: ${q.depth.toFixed(1)}km | ${new Date(q.time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST | Source: USGS`,
        icon:     '🪨',
        location: q.place,
        tag:      'Seismic',
        source:   'USGS',
        realData: true,
      };
      Alerts.injectRealAlert(alert);
      FirebaseDB.pushAlert(alert);
    });
  }

  // ── Derive flood alerts from high rainfall + seismic data ─
  function deriveFloodAirAlerts() {
    // Flood alerts from heavy rain
    Object.entries(state.weather).forEach(([city, w]) => {
      if ((w.rain1h || 0) > 15) {
        const alert = {
          type:     'high',
          title:    `🌊 Heavy Rainfall — ${city}`,
          desc:     `${w.rain1h}mm/hr rain recorded | Humidity: ${w.humidity}% | Wind: ${w.windSpeed}km/h | Source: OpenWeatherMap`,
          icon:     '🌊',
          location: city,
          tag:      'Flood',
          source:   'OpenWeatherMap',
          realData: true,
        };
        Alerts.injectRealAlert(alert);
      }
    });

    // Air quality alerts
    Object.entries(state.airQuality).forEach(([city, aq]) => {
      if (aq.aqi > 200) {
        const alert = {
          type:     aq.aqi > 300 ? 'critical' : 'high',
          title:    `💨 Hazardous Air Quality — ${city}`,
          desc:     `PM2.5: ${aq.pm25} μg/m³ | AQI: ${aq.aqi} (${aq.aqiLevel}) | Source: OpenAQ`,
          icon:     '💨',
          location: city,
          tag:      'Air',
          source:   'OpenAQ',
          realData: true,
        };
        Alerts.injectRealAlert(alert);
        FirebaseDB.pushAlert(alert);
      }
    });
  }

  // ── Full Fetch Cycle ──────────────────────────────────────
  async function fetchAll() {
    state.fetchCount++;
    const startTime = Date.now();

    // Update Firebase system status
    FirebaseDB.updateSystemStatus({ fetching: true, fetchCount: state.fetchCount });

    try {
      // Fetch all in parallel where possible
      const [seismic] = await Promise.all([
        fetchSeismicData(),
      ]);

      // Sequential to avoid rate limiting
      await fetchAirQuality();
      await fetchWeatherAllCities();
      await fetchDisasterAlerts();

      // Derive additional alerts
      deriveFloodAirAlerts();

      state.lastFetch = new Date();

      FirebaseDB.updateSystemStatus({
        fetching:      false,
        lastFetch:     state.lastFetch.toISOString(),
        fetchCount:    state.fetchCount,
        seismicEvents: state.seismic.length,
        aqCities:      Object.keys(state.airQuality).length,
        disasters:     state.disasters.length,
      });

      const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
      console.log(`✅ RealData cycle #${state.fetchCount} complete in ${elapsed}s`);

      // Trigger GPT analysis every hour (on 1st, 12th, 24th... fetch cycle)
      if (state.fetchCount === 1 || state.fetchCount % 12 === 0) {
        setTimeout(() => Analysis.runAnalysis(), 5000); // slight delay
      }

    } catch (e) {
      console.error('RealData.fetchAll error:', e);
      FirebaseDB.updateSystemStatus({ fetching: false, lastError: e.message });
    }

    return state;
  }

  // ── Helper: PM2.5 → US AQI ───────────────────────────────
  function pm25ToAQI(pm25) {
    const breakpoints = [
      [0,    12,    0,   50],
      [12.1, 35.4,  51,  100],
      [35.5, 55.4,  101, 150],
      [55.5, 150.4, 151, 200],
      [150.5,250.4, 201, 300],
      [250.5,350.4, 301, 400],
      [350.5,500.4, 401, 500],
    ];
    for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
      if (pm25 >= cLow && pm25 <= cHigh) {
        return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (pm25 - cLow) + iLow);
      }
    }
    return 500;
  }

  function aqiLevel(aqi) {
    if (aqi <= 50)  return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Unhealthy for Sensitive Groups';
    if (aqi <= 200) return 'Unhealthy';
    if (aqi <= 300) return 'Very Unhealthy';
    return 'Hazardous';
  }

  function disasterIcon(type = '') {
    const t = type.toLowerCase();
    if (t.includes('flood'))     return '🌊';
    if (t.includes('cyclone'))   return '🌀';
    if (t.includes('earth'))     return '🪨';
    if (t.includes('fire'))      return '🔥';
    if (t.includes('drought'))   return '☀️';
    if (t.includes('epidemic'))  return '🏥';
    if (t.includes('landslide')) return '⛰️';
    return '⚠️';
  }

  // ── Public API ────────────────────────────────────────────
  return {
    fetchAll,
    fetchSeismicData,
    fetchAirQuality,
    fetchWeatherAllCities,
    fetchDisasterAlerts,
    get state() { return state; },
  };
})();
