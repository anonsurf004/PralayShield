// ============================================================
// PralayShield — Chart Analytics
// Chart.js powered sensor analytics graphs
// ============================================================

const Charts = (() => {
  let chartInstances = {};

  // ── Time Labels (last 24 hours) ───────────────────────────
  function getTimeLabels(count = 24) {
    const labels = [];
    const now = new Date();
    for (let i = count - 1; i >= 0; i--) {
      const t = new Date(now - i * 60 * 60 * 1000);
      labels.push(t.getHours().toString().padStart(2, "0") + ":00");
    }
    return labels;
  }

  // ── Destroy existing chart ────────────────────────────────
  function destroyChart(id) {
    if (chartInstances[id]) {
      chartInstances[id].destroy();
      delete chartInstances[id];
    }
  }

  // ── Common Chart Options ──────────────────────────────────
  function baseOptions(withLegend = false) {
    return {
      responsive: true,
      maintainAspectRatio: true,
      interaction: { intersect: false, mode: "index" },
      plugins: {
        legend: {
          display: withLegend,
          position: "top",
          labels: {
            font: { family: "Inter", size: 11 },
            color: "#64748b",
            padding: 16,
            usePointStyle: true,
            pointStyleWidth: 8,
          },
        },
        tooltip: {
          backgroundColor: "rgba(255,255,255,0.95)",
          borderColor: "rgba(147,197,253,0.4)",
          borderWidth: 1,
          titleColor: "#0f172a",
          bodyColor: "#475569",
          titleFont: { family: "Rajdhani", weight: "700", size: 13 },
          bodyFont: { family: "Inter", size: 12 },
          padding: 12,
          cornerRadius: 10,
          boxPadding: 4,
        },
      },
      scales: {
        x: {
          grid: { color: "rgba(148,163,184,0.1)", drawBorder: false },
          ticks: { color: "#94a3b8", font: { family: "Inter", size: 10 }, maxTicksLimit: 8 },
          border: { display: false },
        },
        y: {
          grid: { color: "rgba(148,163,184,0.1)", drawBorder: false },
          ticks: { color: "#94a3b8", font: { family: "Inter", size: 10 } },
          border: { display: false },
        },
      },
    };
  }

  // ── Create gradient ───────────────────────────────────────
  function makeGradient(ctx, color1, color2) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, color1);
    gradient.addColorStop(1, color2);
    return gradient;
  }

  // ── Temperature Trend Chart ───────────────────────────────
  function renderTemperatureChart(history) {
    const canvasId = "temp-chart";
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const gradient = makeGradient(ctx, "rgba(245,158,11,0.25)", "rgba(245,158,11,0.01)");
    const gradient2 = makeGradient(ctx, "rgba(239,68,68,0.2)", "rgba(239,68,68,0.01)");

    const tempData = history["temp"] || [];
    const smokeData = history["smoke"] || [];

    chartInstances[canvasId] = new Chart(ctx, {
      type: "line",
      data: {
        labels: getTimeLabels(tempData.length),
        datasets: [
          {
            label: "Temperature (°C)",
            data: tempData.map(v => v.toFixed(1)),
            borderColor: "#f59e0b",
            backgroundColor: gradient,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            borderWidth: 2.5,
            fill: true,
          },
          {
            label: "Smoke (PPM/10)",
            data: smokeData.map(v => (v / 10).toFixed(1)),
            borderColor: "#ef4444",
            backgroundColor: gradient2,
            tension: 0.4,
            pointRadius: 0,
            pointHoverRadius: 5,
            borderWidth: 2,
            fill: true,
            borderDash: [4, 3],
          },
        ],
      },
      options: { ...baseOptions(true), plugins: { ...baseOptions(true).plugins } },
    });
  }

  // ── Seismic Activity Chart ────────────────────────────────
  function renderSeismicChart(history) {
    const canvasId = "seismic-chart";
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const seismicData = history["seismic"] || [];

    chartInstances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels: getTimeLabels(seismicData.length),
        datasets: [{
          label: "Seismic Activity (Richter)",
          data: seismicData.map(v => v.toFixed(2)),
          backgroundColor: seismicData.map(v => {
            if (v >= 6) return "rgba(239,68,68,0.85)";
            if (v >= 4.5) return "rgba(245,158,11,0.75)";
            return "rgba(37,99,235,0.6)";
          }),
          borderColor: seismicData.map(v => {
            if (v >= 6) return "#ef4444";
            if (v >= 4.5) return "#f59e0b";
            return "#2563eb";
          }),
          borderWidth: 1,
          borderRadius: 4,
        }],
      },
      options: {
        ...baseOptions(false),
        scales: {
          ...baseOptions().scales,
          y: {
            ...baseOptions().scales.y,
            max: 9,
            ticks: {
              ...baseOptions().scales.y.ticks,
              callback: v => v + "R",
            },
          },
        },
      },
    });
  }

  // ── Multi-Sensor Radar Chart ──────────────────────────────
  function renderRadarChart(history) {
    const canvasId = "radar-chart";
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    // Normalize each sensor to 0-100%
    const sensors = Dashboard.getSensors();
    const latestNorm = sensors.map(s => {
      const vals = history[s.id] || [];
      const latest = vals[vals.length - 1] || 0;
      return Math.round(((latest - s.min) / (s.max - s.min)) * 100);
    });

    chartInstances[canvasId] = new Chart(ctx, {
      type: "radar",
      data: {
        labels: sensors.map(s => s.name),
        datasets: [
          {
            label: "Current Risk Level (%)",
            data: latestNorm,
            borderColor: "rgba(79,70,229,0.9)",
            backgroundColor: "rgba(79,70,229,0.12)",
            pointBackgroundColor: "#4f46e5",
            pointBorderColor: "#fff",
            pointHoverBackgroundColor: "#fff",
            pointHoverBorderColor: "#4f46e5",
            borderWidth: 2.5,
            pointRadius: 5,
          },
          {
            label: "Warning Threshold",
            data: sensors.map(s => {
              return Math.round(((s.thresholds.warning - s.min) / (s.max - s.min)) * 100);
            }),
            borderColor: "rgba(245,158,11,0.6)",
            backgroundColor: "rgba(245,158,11,0.04)",
            borderWidth: 1.5,
            borderDash: [5, 3],
            pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: {
            display: true,
            position: "top",
            labels: { font: { family: "Inter", size: 11 }, color: "#64748b", usePointStyle: true },
          },
          tooltip: baseOptions().plugins.tooltip,
        },
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: {
              stepSize: 25,
              color: "#94a3b8",
              font: { family: "Inter", size: 10 },
              backdropColor: "transparent",
            },
            grid: { color: "rgba(148,163,184,0.15)" },
            angleLines: { color: "rgba(148,163,184,0.2)" },
            pointLabels: {
              font: { family: "Rajdhani", size: 12, weight: "600" },
              color: "#475569",
            },
          },
        },
      },
    });
  }

  // ── Gas & Flood Area Chart ────────────────────────────────
  function renderGasFloodChart(history) {
    const canvasId = "gas-flood-chart";
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const gasData = history["gas"] || [];
    const floodData = history["flood"] || [];
    const gradientGas = makeGradient(ctx, "rgba(16,185,129,0.3)", "rgba(16,185,129,0.01)");
    const gradientFlood = makeGradient(ctx, "rgba(6,182,212,0.3)", "rgba(6,182,212,0.01)");

    chartInstances[canvasId] = new Chart(ctx, {
      type: "line",
      data: {
        labels: getTimeLabels(gasData.length),
        datasets: [
          {
            label: "Gas Level (PPM)",
            data: gasData.map(v => Math.round(v)),
            borderColor: "#10b981",
            backgroundColor: gradientGas,
            tension: 0.5,
            pointRadius: 0,
            pointHoverRadius: 5,
            borderWidth: 2.5,
            fill: true,
            yAxisID: "y",
          },
          {
            label: "Flood Level (m)",
            data: floodData.map(v => v.toFixed(2)),
            borderColor: "#06b6d4",
            backgroundColor: gradientFlood,
            tension: 0.5,
            pointRadius: 0,
            pointHoverRadius: 5,
            borderWidth: 2.5,
            fill: true,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        ...baseOptions(true),
        scales: {
          x: baseOptions().scales.x,
          y: {
            ...baseOptions().scales.y,
            type: "linear",
            position: "left",
          },
          y1: {
            ...baseOptions().scales.y,
            type: "linear",
            position: "right",
            grid: { drawOnChartArea: false },
          },
        },
      },
    });
  }

  // ── Alert Distribution Doughnut ───────────────────────────
  function renderAlertDistribution() {
    const canvasId = "alert-dist-chart";
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    chartInstances[canvasId] = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: ["Critical", "High", "Medium", "Low"],
        datasets: [{
          data: [5, 12, 23, 31],
          backgroundColor: [
            "rgba(239,68,68,0.85)",
            "rgba(245,158,11,0.8)",
            "rgba(59,130,246,0.75)",
            "rgba(16,185,129,0.75)",
          ],
          borderColor: ["#ef4444", "#f59e0b", "#3b82f6", "#10b981"],
          borderWidth: 1.5,
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true,
        cutout: "70%",
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              font: { family: "Inter", size: 11 },
              color: "#64748b",
              usePointStyle: true,
              padding: 14,
            },
          },
          tooltip: baseOptions().plugins.tooltip,
        },
      },
    });
  }

  // ── Update All Charts ─────────────────────────────────────
  function updateCharts() {
    const history = Dashboard.getSensorHistory();
    renderTemperatureChart(history);
    renderSeismicChart(history);
    renderRadarChart(history);
    renderGasFloodChart(history);
    renderAlertDistribution();
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    // Wait for dashboard to init first
    setTimeout(() => {
      updateCharts();
      // Auto-update charts when sensor data updates
      setInterval(() => {
        const sId = Object.keys(chartInstances)[0];
        if (sId) updateCharts();
      }, CONFIG.SENSOR_UPDATE_INTERVAL * 4);
    }, 500);
  }

  return { init, updateCharts, renderRadarChart };
})();
