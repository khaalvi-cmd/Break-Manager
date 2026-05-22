// ═══════════════════════════════════════════════════════════
//  Break Manager — Backend
//  Stack : Node.js · Express · WebSocket (ws)
//  DB    : data.json  (auto-created on first run)
// ═══════════════════════════════════════════════════════════

const express  = require('express');
const http     = require('http');
const WebSocket = require('ws');
const fs       = require('fs');
const path     = require('path');
const crypto   = require('crypto');

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ───────────────────────────────────────────────────────────
//  Database (JSON file)
// ───────────────────────────────────────────────────────────

const DB_FILE = path.join(__dirname, 'data.json');

const DEFAULTS = {
  users: {
    admin:    { name: 'Admin',           pw: 'admin123',    role: 'admin' },
    mawra:    { name: 'Mawra',           pw: 'mawra123',    role: 'agent' },
    laiba:    { name: 'Laiba',           pw: 'laiba123',    role: 'agent' },
    zesnish:  { name: 'Zesnish/Umer Me', pw: 'zesnish123',  role: 'agent' },
    mudassar: { name: 'Mudassar',        pw: 'mudassar123', role: 'agent' },
    sheeraz:  { name: 'Sheeraz',         pw: 'sheeraz123',  role: 'agent' },
    faysal:   { name: 'Faysal',          pw: 'faysal123',   role: 'agent' },
    saad:     { name: 'Saad',            pw: 'saad123',     role: 'agent' },
    zeeshan:  { name: 'Zeeshan',         pw: 'zeeshan123',  role: 'agent' }
  },
  schedule: {
    mawra:    [{ t:'1st Break',s:'8:00 PM', e:'8:15 PM', d:15 },{ t:'Lunch Break',s:'10:00 PM',e:'10:30 PM',d:30 },{ t:'2nd Break',s:'12:30 AM',e:'12:45 AM',d:15 }],
    laiba:    [{ t:'1st Break',s:'8:15 PM', e:'8:30 PM', d:15 },{ t:'Lunch Break',s:'10:30 PM',e:'11:00 PM',d:30 },{ t:'2nd Break',s:'12:45 AM',e:'1:00 AM', d:15 }],
    zesnish:  [{ t:'1st Break',s:'8:30 PM', e:'8:45 PM', d:15 },{ t:'Lunch Break',s:'11:00 PM',e:'11:30 PM',d:30 },{ t:'2nd Break',s:'1:00 AM', e:'1:15 AM', d:15 }],
    mudassar: [{ t:'1st Break',s:'8:45 PM', e:'9:00 PM', d:15 },{ t:'Lunch Break',s:'11:30 PM',e:'12:00 AM',d:30 },{ t:'2nd Break',s:'1:15 AM', e:'1:30 AM', d:15 }],
    sheeraz:  [{ t:'1st Break',s:'9:00 PM', e:'9:15 PM', d:15 },{ t:'Lunch Break',s:'12:00 AM',e:'12:30 AM',d:30 },{ t:'2nd Break',s:'1:30 AM', e:'1:45 AM', d:15 }],
    faysal:   [{ t:'1st Break',s:'9:15 PM', e:'9:30 PM', d:15 },{ t:'Lunch Break',s:'12:30 AM',e:'1:00 AM', d:30 },{ t:'2nd Break',s:'1:45 AM', e:'2:00 AM', d:15 }],
    saad:     [{ t:'1st Break',s:'9:30 PM', e:'9:45 PM', d:15 },{ t:'Lunch Break',s:'1:00 AM', e:'1:30 AM', d:30 },{ t:'2nd Break',s:'2:00 AM', e:'2:15 AM', d:15 }],
    zeeshan:  [{ t:'1st Break',s:'9:45 PM', e:'10:00 PM',d:15 },{ t:'Lunch Break',s:'1:30 AM', e:'2:00 AM', d:30 },{ t:'2nd Break',s:'2:15 AM', e:'2:30 AM', d:15 }]
  },
  statuses: {},
  logs: {}
};

function dbLoad() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULTS, null, 2));
    return JSON.parse(JSON.stringify(DEFAULTS));
  }
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return JSON.parse(JSON.stringify(DEFAULTS)); }
}

function dbSave(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  wsBroadcast({ type: 'reload' }); // tell ALL clients to refresh
}

// ───────────────────────────────────────────────────────────
//  WebSocket — real-time push
// ───────────────────────────────────────────────────────────

function wsBroadcast(msg) {
  const text = JSON.stringify(msg);
  wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(text); });
}

wss.on('connection', ws => {
  ws.on('error', () => {});
  // Send a welcome ping so the client knows it's live
  ws.send(JSON.stringify({ type: 'connected' }));
});

// ───────────────────────────────────────────────────────────
//  Sessions (in-memory, fine for internal tool)
// ───────────────────────────────────────────────────────────

const sessions = new Map();

function authMiddleware(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const s = sessions.get(token);
  if (!s) return res.status(401).json({ error: 'Please log in' });
  req.session = s;
  next();
}

function adminOnly(req, res, next) {
  authMiddleware(req, res, () => {
    if (req.session.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    next();
  });
}

// ───────────────────────────────────────────────────────────
//  Helper
// ───────────────────────────────────────────────────────────

function shiftDate() {
  const n = new Date();
  // Shifts run into early morning — treat hours <8 as previous shift day
  if (n.getHours() < 8) n.setDate(n.getDate() - 1);
  return n.toISOString().split('T')[0]; // YYYY-MM-DD
}

// ───────────────────────────────────────────────────────────
//  Auth Routes
// ───────────────────────────────────────────────────────────

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const data = dbLoad();
  const id   = (username || '').toLowerCase().trim();
  const user = data.users[id];
  if (!user || user.pw !== password)
    return res.status(401).json({ error: 'Wrong username or password' });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id, name: user.name, role: user.role });
  res.json({ token, id, name: user.name, role: user.role });
});

app.post('/api/logout', authMiddleware, (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  res.json({ ok: true });
});

// ───────────────────────────────────────────────────────────
//  Snapshot — main data endpoint for the frontend
// ───────────────────────────────────────────────────────────

app.get('/api/snapshot', authMiddleware, (req, res) => {
  const data = dbLoad();
  const sd   = shiftDate();
  const mk   = sd.slice(0, 7);
  const monthLogs = data.logs[mk] || [];

  if (req.session.role === 'agent') {
    return res.json({
      role:      'agent',
      schedule:  data.schedule[req.session.id] || [],
      status:    data.statuses[req.session.id] || {},
      todayLogs: monthLogs.filter(l => l.agentId === req.session.id && l.date === sd),
      shiftDate: sd
    });
  }

  // Admin gets full picture
  res.json({
    role:      'admin',
    agents:    Object.entries(data.users)
                 .filter(([, u]) => u.role === 'agent')
                 .map(([id, u]) => ({ id, name: u.name })),
    schedule:  data.schedule,
    statuses:  data.statuses,
    todayLogs: monthLogs.filter(l => l.date === sd),
    shiftDate: sd
  });
});

// ───────────────────────────────────────────────────────────
//  Break Routes
// ───────────────────────────────────────────────────────────

app.post('/api/break/start', authMiddleware, (req, res) => {
  if (req.session.role !== 'agent')
    return res.status(403).json({ error: 'Agents only' });

  const { breakType } = req.body || {};
  const data = dbLoad();
  const sd   = shiftDate();
  const mk   = sd.slice(0, 7);
  const logs = data.logs[mk] || [];

  if (data.statuses[req.session.id]?.onBreak)
    return res.status(400).json({ error: 'You are already on a break' });

  if (logs.some(l => l.agentId === req.session.id && l.date === sd && l.breakType === breakType && l.endTime))
    return res.status(400).json({ error: 'This break was already used today' });

  data.statuses[req.session.id] = {
    onBreak:   true,
    breakType,
    startTime: new Date().toISOString()
  };
  dbSave(data);
  res.json({ ok: true });
});

app.post('/api/break/end', authMiddleware, (req, res) => {
  if (req.session.role !== 'agent')
    return res.status(403).json({ error: 'Agents only' });

  const data = dbLoad();
  const st   = data.statuses[req.session.id];
  if (!st?.onBreak) return res.status(400).json({ error: 'You are not on a break' });

  const endTime     = new Date().toISOString();
  const durationMin = Math.round((new Date(endTime) - new Date(st.startTime)) / 60000);
  const sd  = shiftDate();
  const mk  = sd.slice(0, 7);

  if (!data.logs[mk]) data.logs[mk] = [];
  const lid = `${req.session.id}_${st.breakType}_${sd}`;
  data.logs[mk] = data.logs[mk].filter(l => l.id !== lid);
  data.logs[mk].push({
    id:          lid,
    agentId:     req.session.id,
    agentName:   data.users[req.session.id]?.name || req.session.id,
    breakType:   st.breakType,
    startTime:   st.startTime,
    endTime,
    durationMin,
    date:        sd
  });

  data.statuses[req.session.id] = { onBreak: false };
  dbSave(data);
  res.json({ ok: true });
});

// ───────────────────────────────────────────────────────────
//  Logs Route (admin)
// ───────────────────────────────────────────────────────────

app.get('/api/logs/:month', adminOnly, (req, res) => {
  res.json(dbLoad().logs[req.params.month] || []);
});

// ───────────────────────────────────────────────────────────
//  User Management Routes (admin)
// ───────────────────────────────────────────────────────────

// List all agents
app.get('/api/users', adminOnly, (req, res) => {
  const data = dbLoad();
  res.json(
    Object.entries(data.users)
      .filter(([, u]) => u.role === 'agent')
      .map(([id, u]) => ({ id, name: u.name }))
  );
});

// Add agent
app.post('/api/users', adminOnly, (req, res) => {
  const { username, name, password } = req.body || {};
  if (!username || !name || !password)
    return res.status(400).json({ error: 'Username, name and password are required' });
  if (password.length < 4)
    return res.status(400).json({ error: 'Password must be at least 4 characters' });

  const data = dbLoad();
  const uid  = username.toLowerCase().trim().replace(/\s+/g, '_');
  if (data.users[uid])
    return res.status(400).json({ error: 'Username already exists' });

  data.users[uid]    = { name, pw: password, role: 'agent' };
  data.schedule[uid] = [
    { t: '1st Break',  s: '8:00 PM',  e: '8:15 PM',  d: 15 },
    { t: 'Lunch Break',s: '10:00 PM', e: '10:30 PM', d: 30 },
    { t: '2nd Break',  s: '12:30 AM', e: '12:45 AM', d: 15 }
  ];
  dbSave(data);
  res.json({ ok: true, id: uid, name });
});

// Change agent password
app.patch('/api/users/:id/password', adminOnly, (req, res) => {
  const { password } = req.body || {};
  if (!password || password.length < 4)
    return res.status(400).json({ error: 'Password must be at least 4 characters' });
  const data = dbLoad();
  if (!data.users[req.params.id])
    return res.status(404).json({ error: 'User not found' });
  data.users[req.params.id].pw = password;
  dbSave(data);
  res.json({ ok: true });
});

// Remove agent
app.delete('/api/users/:id', adminOnly, (req, res) => {
  const data = dbLoad();
  if (!data.users[req.params.id] || data.users[req.params.id].role === 'admin')
    return res.status(400).json({ error: 'Cannot remove this user' });
  delete data.users[req.params.id];
  delete data.schedule[req.params.id];
  delete data.statuses[req.params.id];
  dbSave(data);
  res.json({ ok: true });
});

// ───────────────────────────────────────────────────────────
//  Schedule Management Routes (admin)
// ───────────────────────────────────────────────────────────

app.get('/api/schedule', adminOnly, (req, res) => {
  res.json(dbLoad().schedule);
});

app.put('/api/schedule/:agentId', adminOnly, (req, res) => {
  const { schedule } = req.body || {};
  if (!Array.isArray(schedule))
    return res.status(400).json({ error: 'schedule must be an array' });
  const data = dbLoad();
  if (!data.users[req.params.agentId])
    return res.status(404).json({ error: 'Agent not found' });
  data.schedule[req.params.agentId] = schedule;
  dbSave(data);
  res.json({ ok: true });
});

// ───────────────────────────────────────────────────────────
//  Start server
// ───────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n✅  Break Manager is live!`);
  console.log(`    URL  : http://localhost:${PORT}`);
  console.log(`    Login: admin / admin123\n`);
});
