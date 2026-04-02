// ============================================================
// PralayShield — Local Backend Server  (server.js)
// Express + XLSX + EmailJS REST API
// Port: 3001
// ============================================================

const express    = require('express');
const cors       = require('cors');
const bodyParser = require('body-parser');
const xlsx       = require('xlsx');
const path       = require('path');
const fs         = require('fs');
const fetch      = require('node-fetch');

const app  = express();
const PORT = 3001;

// ── EmailJS (uses your existing config.js credentials) ───────
const EJS = {
  service:  'service_qwk6vjq',
  template: 'template_1j7rh3r',
  pubKey:   'ro_n0_4wi_qpeThXU',
  url:      'https://api.emailjs.com/api/v1.0/email/send',
};

// ── Excel file setup ─────────────────────────────────────────
const DATA_DIR   = path.join(__dirname, 'data');
const EXCEL_PATH = path.join(DATA_DIR, 'users.xlsx');
const SHEET      = 'PralayShield Users';

const HEADERS = [
  'ID','Name','Email','Password',
  'State','District','City',
  'Latitude','Longitude','IP',
  'RegisteredAt','LastLoginAt','AlertsReceived'
];

// ── Middleware ───────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(bodyParser.json());
app.use(express.static(__dirname));

// ── Excel helpers ────────────────────────────────────────────
function ensureExcel() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(EXCEL_PATH)) {
    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.aoa_to_sheet([HEADERS]);
    ws['!cols'] = HEADERS.map(h => ({ wch: Math.max(h.length + 4, 16) }));
    xlsx.utils.book_append_sheet(wb, ws, SHEET);
    xlsx.writeFile(wb, EXCEL_PATH);
    console.log('📗 Created users.xlsx at', EXCEL_PATH);
  }
}

function getUsers() {
  ensureExcel();
  const wb = xlsx.readFile(EXCEL_PATH);
  const ws = wb.Sheets[SHEET];
  return ws ? xlsx.utils.sheet_to_json(ws) : [];
}

function saveUsers(users) {
  ensureExcel();
  const wb = xlsx.utils.book_new();
  const ws = xlsx.utils.json_to_sheet(users, { header: HEADERS });
  ws['!cols'] = HEADERS.map(() => ({ wch: 20 }));
  xlsx.utils.book_append_sheet(wb, ws, SHEET);
  xlsx.writeFile(wb, EXCEL_PATH);
}

function norm(s) { return (s || '').toLowerCase().trim(); }

function hashPwd(p) {
  return Buffer.from(p + ':ps_salt_2026').toString('base64');
}

// ── EmailJS helper ───────────────────────────────────────────
async function sendEmail(toEmail, toName, alertTitle, alertLoc, alertSev, alertDesc) {
  const time = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  try {
    const body = {
      service_id:  EJS.service,
      template_id: EJS.template,
      user_id:     EJS.pubKey,
      template_params: {
        to_email:       toEmail,
        to_name:        toName || toEmail.split('@')[0],
        from_name:      'PralayShield Alert System',
        reply_to:       'noreply@pralayshield.in',
        subject:        `🚨 [${alertSev.toUpperCase()}] PralayShield Alert — ${alertLoc}`,
        alert_title:    alertTitle,
        alert_location: alertLoc,
        alert_severity: alertSev.toUpperCase(),
        alert_time:     time,
        message:        `⚠️ DISASTER ALERT (${alertSev.toUpperCase()})\n\n${alertTitle}\n📍 ${alertLoc}\n⏰ ${time}\n\n${alertDesc || 'Take immediate precautions and follow local authority guidelines.'}\n\nEmergency: Call 112\n— PralayShield Team`,
      }
    };
    const res = await fetch(EJS.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const txt = await res.text();
    if (res.ok) { console.log(`  ✅ Email → ${toEmail}`); return true; }
    console.warn(`  ⚠️ EmailJS fail (${toEmail}): ${txt}`);
    return false;
  } catch (e) {
    console.error(`  ❌ Email error (${toEmail}):`, e.message);
    return false;
  }
}

// ── Location match ───────────────────────────────────────────
function userInArea(user, alertState, alertDistrict) {
  if (!user.State) return false;
  const uState = norm(user.State);
  const aState = norm(alertState || '');
  if (!aState) return false;
  // State must match
  if (!uState.includes(aState) && !aState.includes(uState)) return false;
  // District optional — if provided, check it too
  if (alertDistrict && user.District) {
    const uDist = norm(user.District);
    const aDist = norm(alertDistrict);
    return uDist.includes(aDist) || aDist.includes(uDist);
  }
  return true; // state match is enough
}

// ═══════════════════════════════════════════════════════════
//  ROUTES
// ═══════════════════════════════════════════════════════════

// POST /api/register
app.post('/api/register', (req, res) => {
  const { name, email, password, state, district, city, lat, lng } = req.body;
  if (!email || !password) return res.status(400).json({ success:false, error:'Email and password required.' });

  const users = getUsers();
  if (users.find(u => norm(u.Email) === norm(email)))
    return res.status(409).json({ success:false, error:'Email already registered. Please log in.' });

  const user = {
    ID:             Date.now().toString(),
    Name:           name || email.split('@')[0],
    Email:          email.toLowerCase().trim(),
    Password:       hashPwd(password),
    State:          state    || '',
    District:       district || '',
    City:           city     || '',
    Latitude:       lat      || '',
    Longitude:      lng      || '',
    IP:             req.ip   || '',
    RegisteredAt:   new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),
    LastLoginAt:    new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),
    AlertsReceived: 0,
  };
  users.push(user);
  saveUsers(users);
  console.log(`✅ Registered: ${user.Email} | ${user.State}, ${user.District}`);
  const { Password:_, ...safe } = user;
  res.json({ success:true, user:safe });
});

// POST /api/login
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success:false, error:'Email and password required.' });

  const users = getUsers();
  const user  = users.find(u => norm(u.Email) === norm(email));
  if (!user) return res.status(404).json({ success:false, error:'No account found. Please sign up first.' });
  if (user.Password !== hashPwd(password))
    return res.status(401).json({ success:false, error:'Incorrect password.' });

  const idx = users.indexOf(user);
  users[idx].LastLoginAt = new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'});
  saveUsers(users);
  console.log(`🔐 Login: ${user.Email}`);
  const { Password:_, ...safe } = user;
  res.json({ success:true, user:safe });
});

// PATCH /api/update-location
app.patch('/api/update-location', (req, res) => {
  const { email, state, district, city, lat, lng } = req.body;
  if (!email) return res.status(400).json({ success:false, error:'Email required.' });
  const users = getUsers();
  const idx   = users.findIndex(u => norm(u.Email) === norm(email));
  if (idx === -1) return res.status(404).json({ success:false, error:'User not found.' });
  if (state)    users[idx].State     = state;
  if (district) users[idx].District  = district;
  if (city)     users[idx].City      = city;
  if (lat)      users[idx].Latitude  = lat;
  if (lng)      users[idx].Longitude = lng;
  saveUsers(users);
  console.log(`📍 Location updated: ${email} → ${state}, ${district}`);
  res.json({ success:true });
});

// POST /api/send-alert   — called by alerts.js on new critical/high alert
app.post('/api/send-alert', async (req, res) => {
  const { title, location, severity, description, state, district } = req.body;
  if (!title) return res.status(400).json({ success:false, error:'Alert title required.' });

  const users   = getUsers();
  const targets = users.filter(u => userInArea(u, state || location, district));

  console.log(`📧 Alert "${title}" → ${targets.length} user(s) in [${state||location}]`);

  if (targets.length === 0)
    return res.json({ success:true, sent:0, msg:'No registered users in this area.' });

  let sent = 0;
  for (const u of targets) {
    const ok = await sendEmail(u.Email, u.Name, title, location, severity||'high', description);
    if (ok) {
      sent++;
      const idx = users.findIndex(x => x.Email === u.Email);
      if (idx !== -1) users[idx].AlertsReceived = (parseInt(users[idx].AlertsReceived)||0) + 1;
    }
  }
  saveUsers(users);
  res.json({ success:true, sent, total:targets.length });
});

// GET /api/users
app.get('/api/users', (req, res) => {
  const safe = getUsers().map(({ Password:_, ...u }) => u);
  res.json({ success:true, count:safe.length, users:safe });
});

// GET /api/status
app.get('/api/status', (req, res) => {
  res.json({ success:true, port:PORT, users:getUsers().length, excel:EXCEL_PATH });
});

// Start
app.listen(PORT, () => {
  ensureExcel();
  console.log('\n╔═══════════════════════════════════════════╗');
  console.log('║  🛡️  PralayShield Backend — Port ' + PORT + '     ║');
  console.log('║  Excel: data/users.xlsx                  ║');
  console.log('╚═══════════════════════════════════════════╝\n');
});
