// ============================================================
// PralayShield — GPT AI Analysis + Rich Email Report Module
// Compiles real open-source data → GPT analysis → EmailJS
// Email includes: AI risk assessment, raw data, recommendations
// ============================================================

const Analysis = (() => {

  let isRunning   = false;
  let runCount    = 0;

  // ── Build GPT Prompt from real-world data ─────────────────
  function buildAnalysisPrompt() {
    const { seismic, airQuality, weather, disasters } = RealData.state;
    const now = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'full',
      timeStyle: 'medium',
    });

    let prompt = `You are a senior disaster risk analyst for India's National Disaster Management Authority (NDMA). Analyze the following LIVE, REAL-TIME data and produce a structured risk intelligence report.

Report timestamp: ${now} IST
Data sources: USGS Earthquake API • OpenAQ Air Quality • OpenWeatherMap • ReliefWeb (UN)

`;

    // Seismic section
    if (seismic.length) {
      const top = seismic.slice(0, 8);
      const maxMag = Math.max(...top.map(q => q.magnitude));
      prompt += `## SEISMIC ACTIVITY — India Region (Last 24 hours)\n`;
      prompt += `Total events: ${seismic.length} | Maximum magnitude: M${maxMag.toFixed(1)}\n`;
      top.forEach(q => {
        const time = new Date(q.time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', timeStyle: 'short', dateStyle: 'short' });
        prompt += `  • M${q.magnitude.toFixed(1)} | ${q.place} | Depth: ${q.depth.toFixed(1)}km | ${time} IST\n`;
      });
      prompt += '\n';
    } else {
      prompt += `## SEISMIC ACTIVITY\nNo significant seismic events recorded in the last 24 hours.\n\n`;
    }

    // Air quality section
    if (Object.keys(airQuality).length) {
      prompt += `## AIR QUALITY (Real-time PM2.5, μg/m³)\n`;
      Object.entries(airQuality).forEach(([city, aq]) => {
        const flag = aq.aqi > 300 ? '🔴 HAZARDOUS' : aq.aqi > 200 ? '🟠 VERY UNHEALTHY' : aq.aqi > 150 ? '🟡 UNHEALTHY' : aq.aqi > 100 ? '🟡 MODERATE' : '🟢 GOOD';
        prompt += `  • ${city}: PM2.5=${aq.pm25} μg/m³ | AQI=${aq.aqi} | ${flag}\n`;
      });
      prompt += '\n';
    }

    // Weather section
    if (Object.keys(weather).length) {
      prompt += `## WEATHER CONDITIONS (Real-time)\n`;
      Object.entries(weather).forEach(([city, w]) => {
        prompt += `  • ${city}: ${w.temp}°C | ${w.description} | Wind: ${w.windSpeed}km/h | Humidity: ${w.humidity}%`;
        if (w.rain1h) prompt += ` | Rain: ${w.rain1h}mm/hr ⚠️`;
        prompt += '\n';
      });
      prompt += '\n';
    }

    // Disaster alerts section
    if (disasters.length) {
      prompt += `## ACTIVE DISASTER EVENTS (UN ReliefWeb)\n`;
      prompt += `Total active: ${disasters.length}\n`;
      disasters.slice(0, 8).forEach(d => {
        prompt += `  • ${d.name} | Type: ${d.type} | Status: ${d.status}\n`;
      });
      prompt += '\n';
    }

    // What to analyze
    prompt += `## ANALYSIS REQUIRED

Provide a comprehensive disaster intelligence report with exactly these sections:

**1. OVERALL RISK LEVEL** — One of: CRITICAL / HIGH / MEDIUM / LOW, with brief justification.

**2. PRIMARY THREATS** — Top 3 most urgent threats with affected regions and estimated impact.

**3. VULNERABLE POPULATIONS** — Which states/regions and populations are at highest risk, and why.

**4. NDRF/SDRF RECOMMENDATIONS** — Specific, actionable steps for emergency responders in the next 12-24 hours.

**5. 48-HOUR OUTLOOK** — Forecast of how conditions are likely to evolve based on current data.

**6. ALERT THRESHOLDS BREACHED** — List specific sensors/metrics that have exceeded safe thresholds.

Be precise, data-driven, and include specific numbers from the data above. Format using bold headings.
Avoid generic statements. Write as if briefing the NDMA Director-General.`;

    return prompt;
  }

  // ── Format Rich Email Body ────────────────────────────────
  function formatEmailReport(gptAnalysis) {
    const { seismic, airQuality, weather, disasters } = RealData.state;
    const now = new Date().toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'full',
      timeStyle: 'medium',
    });

    const maxMag    = seismic.length ? Math.max(...seismic.map(q => q.magnitude)) : 0;
    const avgAQI    = Object.values(airQuality).length
      ? Math.round(Object.values(airQuality).reduce((a, b) => a + b.aqi, 0) / Object.values(airQuality).length)
      : null;
    const disasterCount = disasters.length;

    // Determine overall severity badge
    const riskLevel = maxMag >= 6.0 || (avgAQI && avgAQI > 300) || disasterCount >= 5
      ? '🔴 CRITICAL'
      : maxMag >= 4.5 || (avgAQI && avgAQI > 200) || disasterCount >= 3
        ? '🟠 HIGH'
        : maxMag >= 3.5 || (avgAQI && avgAQI > 150) || disasterCount >= 1
          ? '🟡 MEDIUM'
          : '🟢 LOW';

    const subject = `🛡️ PralayShield Disaster Intelligence Report | ${riskLevel} | ${now} IST`;

    // Build email body
    let body = ``;
    body += `╔══════════════════════════════════════════════════════════════╗\n`;
    body += `║         🛡️  PRALAYSHIELD — DISASTER INTELLIGENCE REPORT      ║\n`;
    body += `╠══════════════════════════════════════════════════════════════╣\n`;
    body += `║  Status: ${riskLevel.padEnd(52)}║\n`;
    body += `║  Generated: ${now.substring(0,49).padEnd(50)}║\n`;
    body += `╚══════════════════════════════════════════════════════════════╝\n\n`;

    body += `Data Sources: USGS • OpenAQ • OpenWeatherMap • ReliefWeb (UN)\n`;
    body += `Analysis Engine: OpenAI GPT (${CONFIG.OPENAI_MODEL})\n`;
    body += `Report #${++runCount}\n\n`;

    body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    body += `  📊 DATA SNAPSHOT\n`;
    body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

    body += `  Seismic Events (India, 24hr): ${seismic.length}`;
    if (maxMag > 0) body += ` | Max magnitude: M${maxMag.toFixed(1)}`;
    body += '\n';
    if (avgAQI !== null) body += `  Avg Air Quality Index: ${avgAQI} | ${aiqLevel(avgAQI)}\n`;
    body += `  Active Disaster Events: ${disasterCount}\n`;
    body += `  Weather Stations Reporting: ${Object.keys(weather).length}/6\n\n`;

    // Seismic detail
    if (seismic.length) {
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
      body += `  🪨 SEISMIC ACTIVITY — USGS LIVE FEED\n`;
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
      seismic.slice(0, 8).forEach(q => {
        const t = new Date(q.time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', timeStyle: 'short', dateStyle: 'short' });
        const flag = q.magnitude >= 5.5 ? '⚠️ STRONG' : q.magnitude >= 4.5 ? '🟡 MOD' : '•';
        body += `  ${flag} M${q.magnitude.toFixed(1)} | ${q.place}\n`;
        body += `     Depth: ${q.depth.toFixed(1)}km | Time: ${t} IST\n`;
      });
      body += '\n';
    }

    // Air quality detail
    if (Object.keys(airQuality).length) {
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
      body += `  💨 AIR QUALITY — OpenAQ LIVE SENSORS\n`;
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
      Object.entries(airQuality).forEach(([city, aq]) => {
        const bar  = '█'.repeat(Math.min(10, Math.round(aq.aqi / 50))) + '░'.repeat(Math.max(0, 10 - Math.round(aq.aqi / 50)));
        body += `  ${city.padEnd(12)}: PM2.5=${String(aq.pm25).padStart(6)} μg/m³ | AQI=${String(aq.aqi).padStart(3)} | ${bar} ${aq.aqiLevel}\n`;
      });
      body += '\n';
    }

    // Weather detail
    if (Object.keys(weather).length) {
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
      body += `  🌤️ WEATHER — OpenWeatherMap LIVE\n`;
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
      Object.entries(weather).forEach(([city, w]) => {
        body += `  ${city.padEnd(12)}: ${String(w.temp).padStart(3)}°C | ${w.description.padEnd(20)} | Wind: ${w.windSpeed}km/h | Humidity: ${w.humidity}%`;
        if (w.rain1h) body += ` | 🌧️ Rain: ${w.rain1h}mm/hr`;
        body += '\n';
      });
      body += '\n';
    }

    // Disasters
    if (disasters.length) {
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
      body += `  🌐 ACTIVE DISASTERS — UN ReliefWeb\n`;
      body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
      disasters.slice(0, 8).forEach(d => {
        const statusIcon = d.status === 'alert' ? '🔴' : d.status === 'ongoing' ? '🟠' : '🟡';
        body += `  ${statusIcon} ${d.name}\n     Type: ${d.type} | Status: ${d.status}\n`;
      });
      body += '\n';
    }

    // GPT Analysis section
    body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    body += `  🤖 AI RISK ANALYSIS — OpenAI ${CONFIG.OPENAI_MODEL.toUpperCase()}\n`;
    body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    body += gptAnalysis + '\n\n';

    // Footer
    body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    body += `  📞 EMERGENCY CONTACTS\n`;
    body += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
    body += `  National Emergency: 112    |  NDMA Control Room: 1078\n`;
    body += `  Flood Control:      1913   |  Fire Emergency:     101\n`;
    body += `  Medical Emergency:  108    |  Coast Guard:        1554\n\n`;
    body += `  This report is auto-generated by PralayShield Disaster Command.\n`;
    body += `  Data refreshes every 5 minutes. Analysis runs every 30 minutes.\n`;
    body += `  Sources: USGS • OpenAQ • OpenWeatherMap • UN ReliefWeb • OpenAI GPT\n`;

    return { subject, body };
  }

  // ── Run full analysis cycle ───────────────────────────────
  async function runAnalysis() {
    if (isRunning) {
      console.log('Analysis already running, skipping');
      return;
    }
    isRunning = true;

    try {
      Alerts.showToast('medium', '🤖 AI Analysis Running', 'Compiling real-time data for GPT risk assessment…');

      // 1. Build prompt from real data
      const prompt = buildAnalysisPrompt();

      // 2. Call OpenAI GPT
      const gptAnalysis = await API.fetchAIAnalysis(prompt);

      if (!gptAnalysis) {
        Alerts.showToast('medium', '⚠️ Analysis skipped', 'OpenAI API not configured');
        return;
      }

      // 3. Format rich email
      const { subject, body } = formatEmailReport(gptAnalysis);

      // 4. Send via EmailJS
      const emailSent = await API.sendAlertEmail({
        type:             'analysis',
        title:            subject,
        desc:             body.substring(0, 300) + '…',
        location:         'India (All Regions)',
        tag:              'AI Analysis',
        _customMessage:   body,
        _customSubject:   subject,
      });

      // 5. Store result in Firebase
      await FirebaseDB.logAnalysis({
        timestamp:    Date.now(),
        subject,
        summary:      gptAnalysis.substring(0, 800),
        riskLevel:    extractRiskLevel(gptAnalysis),
        seismicCount: RealData.state.seismic.length,
        disasters:    RealData.state.disasters.length,
        emailSent:    emailSent !== false,
      });

      Alerts.showToast('success', '📧 Report Sent', `AI disaster analysis emailed to ${CONFIG.ADMIN_EMAIL}`);

      // Add as a special alert in the feed
      Alerts.addAlert({
        type:     'medium',
        title:    '🤖 AI Disaster Report Generated',
        desc:     `Full AI analysis compiled from ${RealData.state.seismic.length} seismic events, ${Object.keys(RealData.state.airQuality).length} AQ stations, ${RealData.state.disasters.length} disaster events — emailed to ${CONFIG.ADMIN_EMAIL}`,
        icon:     '🤖',
        location: 'System',
        tag:      'AI Report',
      });

    } catch (e) {
      console.error('Analysis.runAnalysis error:', e);
      Alerts.showToast('medium', '❌ Analysis Error', e.message);
    } finally {
      isRunning = false;
    }
  }

  // ── Helper: extract risk level from GPT response ──────────
  function extractRiskLevel(text) {
    const upper = text.toUpperCase();
    if (upper.includes('CRITICAL')) return 'CRITICAL';
    if (upper.includes('HIGH'))     return 'HIGH';
    if (upper.includes('MEDIUM'))   return 'MEDIUM';
    return 'LOW';
  }

  function aiqLevel(aqi) {
    if (aqi <= 50)  return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Sensitive Groups';
    if (aqi <= 200) return 'Unhealthy';
    if (aqi <= 300) return 'Very Unhealthy';
    return 'Hazardous';
  }

  return {
    runAnalysis,
    get isRunning() { return isRunning; },
    get runCount()  { return runCount; },
  };
})();
