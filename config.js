// ============================================================
// PralayShield — API Configuration
// ============================================================
// Copy config.example.js to config.js and fill in your keys.
// This file is gitignored to protect your credentials.
// ============================================================

const CONFIG = {

  // ══════════════════════════════════════════════════════════
  //  FIREBASE REALTIME DATABASE (optional)
  //  Setup: console.firebase.google.com → New project →
  //         Realtime Database → Create → Copy config below
  // ══════════════════════════════════════════════════════════
  FIREBASE: {
    apiKey:            "YOUR_FIREBASE_API_KEY",
    authDomain:        "YOUR_PROJECT.firebaseapp.com",
    databaseURL:       "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
    projectId:         "YOUR_PROJECT_ID",
    storageBucket:     "YOUR_PROJECT.appspot.com",
    messagingSenderId: "YOUR_SENDER_ID",
    appId:             "YOUR_APP_ID",
  },
  // Set to true once Firebase is configured above
  FIREBASE_ENABLED: false,

  // ══════════════════════════════════════════════════════════
  //  ADMIN ALERT EMAIL — All Critical/High alerts auto-forward
  // ══════════════════════════════════════════════════════════
  ADMIN_EMAIL: "your@email.com",
  EMAIL_MIN_SEVERITY: "high",

  // ── EmailJS (https://emailjs.com) ─────────────────────────
  EMAILJS_SERVICE_ID:  "YOUR_EMAILJS_SERVICE_ID",
  EMAILJS_TEMPLATE_ID: "YOUR_EMAILJS_TEMPLATE_ID",
  EMAILJS_PUBLIC_KEY:  "YOUR_EMAILJS_PUBLIC_KEY",

  // ── OpenWeatherMap (https://openweathermap.org/api) ───────
  OPENWEATHER_API_KEY: "YOUR_OPENWEATHER_API_KEY",

  // ── OpenAI GPT (https://platform.openai.com) ─────────────
  OPENAI_API_KEY: "YOUR_OPENAI_API_KEY",
  OPENAI_MODEL: "gpt-3.5-turbo",

  // ── Map Settings (OpenStreetMap — no key needed) ──────────
  DEFAULT_LAT: 20.5937,
  DEFAULT_LNG: 78.9629,
  DEFAULT_ZOOM: 5,

  // ── Update Intervals ──────────────────────────────────────
  SENSOR_UPDATE_INTERVAL: 5000,
  ALERT_UPDATE_INTERVAL:  8000,

  // ── Weather Cities ────────────────────────────────────────
  WEATHER_CITIES: [
    { name: "Mumbai",    lat: 19.0760, lon: 72.8777 },
    { name: "Chennai",   lat: 13.0827, lon: 80.2707 },
    { name: "Kolkata",   lat: 22.5726, lon: 88.3639 },
    { name: "Delhi",     lat: 28.6139, lon: 77.2090 },
    { name: "Bengaluru", lat: 12.9716, lon: 77.5946 },
    { name: "Hyderabad", lat: 17.3850, lon: 78.4867 },
  ],

  // ── Raspberry Pi Sensor Node ──────────────────────────────
  //  Run pi_server.py on your Pi, then set its IP below
  PI_HOST:          'http://YOUR_PI_IP:5000',
  PI_POLL_INTERVAL: 3000,

  // ── Backend API URL ───────────────────────────────────────
  //  Local: http://localhost:3001
  //  Production (Render): https://your-app.onrender.com
  API_BASE_URL: 'https://pralayshield-backend.onrender.com',

  // ── Broadcast — Fast2SMS (India SMS) ─────────────────────
  FAST2SMS_API_KEY: "YOUR_FAST2SMS_API_KEY",

  // ── Broadcast — Telegram Bot ──────────────────────────────
  TELEGRAM_BOT_TOKEN: "YOUR_TELEGRAM_BOT_TOKEN",
  TELEGRAM_CHAT_ID:   "YOUR_TELEGRAM_CHAT_ID",

  // ── Broadcast — WhatsApp (CallMeBot) ─────────────────────
  CALLMEBOT_PHONE:   "YOUR_WHATSAPP_PHONE",
  CALLMEBOT_API_KEY: "YOUR_CALLMEBOT_API_KEY",
};
