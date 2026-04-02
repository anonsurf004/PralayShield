<div align="center">

# 🛡️ PralayShield

### Intelligent Disaster Management System for India

*Real-time, location-aware disaster alert platform — geo-filtered email notifications, live sensor dashboard, and AI-powered emergency response.*

[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Node.js](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=flat-square&logo=nodedotjs)](https://nodejs.org/)
[![Status](https://img.shields.io/badge/Status-Active-brightgreen?style=flat-square)]()
[![Made for India](https://img.shields.io/badge/Made%20for-India%20🇮🇳-orange?style=flat-square)]()

[✨ Features](#-features) • [🚀 Quick Start](#-quick-start) • [⚙️ Configuration](#%EF%B8%8F-configuration) • [🌐 Deploy](#-deploy-to-production) • [📁 Structure](#-project-structure)

</div>

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 **Login / Sign Up** | Email-based auth, user data stored locally in Excel |
| 📍 **GPS Auto-Detection** | Detects your State & District automatically via browser GPS |
| 📧 **Geo-Filtered Email Alerts** | Critical/High alerts emailed **only** to users in the affected area |
| 🗺️ **Live Disaster Map** | OpenStreetMap with flood zones, fire alerts, seismic hotspots |
| 📊 **Sensor Analytics** | 1,240+ sensors — temperature, seismic, gas, flood level |
| 🤖 **AI Chatbot (PRALAY-AI)** | Disaster guidance powered by OpenAI GPT-3.5 |
| 📣 **Broadcast System** | SMS, Telegram, WhatsApp & email broadcast |
| 🍓 **Raspberry Pi Integration** | Real-time sensor data from Pi sensor node |
| 🌦️ **Live Weather** | OpenWeatherMap integration across 6 major Indian cities |

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) v16 or higher
- Internet connection (for maps, weather API, EmailJS)

### 1. Clone the repository
```bash
git clone https://github.com/anonsurf004/PralayShield.git
cd PralayShield
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure API Keys
```bash
copy config.example.js config.js   # Windows
cp config.example.js config.js      # Mac/Linux
```
Then open `config.js` and fill in your keys (see [Configuration](#%EF%B8%8F-configuration) below).

### 4. Run the app

**Option A — One-click (Windows):**
```
start.bat
```

**Option B — Manual:**
```bash
node server.js
```

Then open:
- **Login Page:** http://localhost:3001/login.html
- **Dashboard:** http://localhost:3001/index.html

---

## ⚙️ Configuration

Open `config.js` and fill in your API keys:

| Key | Service | Free Tier | Get it from |
|---|---|---|---|
| `EMAILJS_SERVICE_ID` | EmailJS | ✅ 200 emails/mo | [emailjs.com](https://emailjs.com) |
| `EMAILJS_TEMPLATE_ID` | EmailJS | ✅ | Your template ID |
| `EMAILJS_PUBLIC_KEY` | EmailJS | ✅ | Account → API Keys |
| `OPENWEATHER_API_KEY` | OpenWeatherMap | ✅ 60 calls/min | [openweathermap.org](https://openweathermap.org/api) |
| `OPENAI_API_KEY` | OpenAI GPT | 💳 Pay-as-you-go | [platform.openai.com](https://platform.openai.com) |
| `FAST2SMS_API_KEY` | SMS (India) | ✅ Free credits | [fast2sms.com](https://fast2sms.com) |
| `TELEGRAM_BOT_TOKEN` | Telegram Alerts | ✅ Free | [@BotFather](https://t.me/BotFather) |

> **Note:** OpenStreetMap and Nominatim (reverse geocoding) require **no API key**.

---

## 🌐 Deploy to Production

### Frontend (GitHub Pages — Free)

1. Go to your repository → **Settings** → **Pages**
2. Set source to **`main` branch / root folder**
3. Your dashboard will be live at:
   `https://anonsurf004.github.io/PralayShield/index.html`

> ⚠️ GitHub Pages is static only. The login/register features require the backend (see below).

---

### Backend (Render.com — Free)

The Node.js backend handles user registration, login, and geo-filtered email alerts.

1. Sign up at [render.com](https://render.com)
2. Click **New → Web Service** → Connect your GitHub repo `anonsurf004/PralayShield`
3. Render auto-detects `render.yaml` and configures the service
4. Add Environment Variables in Render dashboard:
   ```
   EMAILJS_SERVICE_ID   = your_value
   EMAILJS_TEMPLATE_ID  = your_value
   EMAILJS_PUBLIC_KEY   = your_value
   ```
5. Once deployed, copy your Render URL (e.g. `https://pralayshield-backend.onrender.com`)
6. Update `config.js`:
   ```js
   API_BASE_URL: 'https://pralayshield-backend.onrender.com'
   ```

---

## 📧 How Geo-Email Works

```
User signs up → GPS detects State & District → Stored in users.xlsx
      ↓
Alert fires for "Assam, Kamrup" (Critical)
      ↓
Backend queries all users in Assam → Kamrup
      ↓
Personalized email sent to each matched user via EmailJS
      ↓
Zero noise — users only get alerts relevant to their area
```

---

## 🍓 Raspberry Pi Setup

Run `pi_server.py` on your Raspberry Pi:
```bash
python3 pi_server.py
```
Set `PI_HOST` in `config.js` to your Pi's local IP (e.g. `http://192.168.1.100:5000`).

The dashboard will automatically poll the Pi every 3 seconds and display live sensor readings.

---

## 📁 Project Structure

```
PralayShield/
├── index.html           # Main dashboard (Leaflet map, sensors, AI chat)
├── login.html           # Login / Sign Up page
├── server.js            # Express backend (API + Excel + Email)
├── config.js            # Your API keys (gitignored — use config.example.js)
├── config.example.js    # Template — copy to config.js
├── render.yaml          # Render.com auto-deploy config
├── start.bat            # One-click Windows launcher
├── pi_server.py         # Raspberry Pi HTTP sensor server
├── package.json
├── css/
│   └── style.css        # Full dark-mode design system
└── js/
    ├── app.js           # App router & navigation
    ├── alerts.js        # Alert feed & geo-email dispatch
    ├── api.js           # Weather, OpenAI, EmailJS
    ├── map.js           # Leaflet / OpenStreetMap
    ├── charts.js        # Chart.js analytics
    ├── dashboard.js     # KPI cards & sensor display
    ├── geoalert.js      # User location & geo-filtering
    ├── broadcast.js     # SMS / Telegram / WhatsApp
    ├── analysis.js      # AI disaster analysis
    ├── chatbot.js       # PRALAY-AI chatbot
    ├── firebase.js      # Firebase Realtime DB (optional)
    ├── realdata.js      # Live data from USGS / ReliefWeb
    └── pi_sensor.js     # Raspberry Pi polling
```

---

## 🏗️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Vanilla HTML5, CSS3, JavaScript (ES6+) |
| **Maps** | Leaflet.js + OpenStreetMap + Nominatim |
| **Charts** | Chart.js |
| **Backend** | Node.js + Express |
| **Database** | XLSX (local Excel file) |
| **Email** | EmailJS REST API |
| **AI** | OpenAI GPT-3.5-turbo |
| **Weather** | OpenWeatherMap API |
| **Sensors** | Raspberry Pi HTTP endpoint |
| **SMS** | Fast2SMS (India) |
| **Messaging** | Telegram Bot API + CallMeBot (WhatsApp) |

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/AmazingFeature`
3. Commit your changes: `git commit -m 'Add some AmazingFeature'`
4. Push to the branch: `git push origin feature/AmazingFeature`
5. Open a Pull Request

---

## 📄 License

MIT License — free to use, modify and distribute. See [LICENSE](LICENSE) for details.

---

<div align="center">
<sub>Built with ❤️ for India's disaster preparedness. 🇮🇳</sub>
</div>