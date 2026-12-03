const http = require('http');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'trips.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

function readTrips() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
  catch { return []; }
}
function saveTrips(trips) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(trips, null, 2));
}
function send(res, status, data, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
}
function body(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => raw += chunk);
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(new Error('Invalid JSON')); }
    });
  });
}
function safeFile(urlPath) {
  const requested = urlPath === '/' ? 'index.html' : decodeURIComponent(urlPath.slice(1));
  const full = path.resolve(PUBLIC_DIR, requested);
  return full.startsWith(PUBLIC_DIR) ? full : null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/api/trips' && req.method === 'GET') {
      return send(res, 200, readTrips());
    }
    if (url.pathname === '/api/trips' && req.method === 'POST') {
      const input = await body(req);
      if (!input.name || !Array.isArray(input.members) || input.members.filter(x => x.trim()).length < 2)
        return send(res, 400, { error: 'Enter a trip name and at least two members.' });
      const trip = {
        id: randomUUID(), name: String(input.name).trim(),
        destination: String(input.destination || '').trim(),
        currency: String(input.currency || 'INR'),
        members: input.members.map(x => String(x).trim()).filter(Boolean),
        expenses: [], createdAt: new Date().toISOString()
      };
      const trips = readTrips(); trips.unshift(trip); saveTrips(trips);
      return send(res, 201, trip);
    }
    const match = url.pathname.match(/^\/api\/trips\/([^/]+)(?:\/expenses\/([^/]+))?$/);
    if (match) {
      const trips = readTrips();
      const trip = trips.find(t => t.id === match[1]);
      if (!trip) return send(res, 404, { error: 'Trip not found.' });
      if (!match[2] && req.method === 'DELETE') {
        saveTrips(trips.filter(t => t.id !== trip.id));
        return send(res, 200, { success: true });
      }
      if (!match[2] && req.method === 'GET') return send(res, 200, trip);
      if (url.pathname.endsWith('/expenses') && req.method === 'POST') {
        const input = await body(req);
        const amount = Number(input.amount);
        if (!input.title || !trip.members.includes(input.paidBy) || !Number.isFinite(amount) || amount <= 0)
          return send(res, 400, { error: 'Enter a title, valid amount and trip member who paid.' });
        const participants = Array.isArray(input.participants)
          ? input.participants.filter(m => trip.members.includes(m)) : trip.members;
        if (!participants.length) return send(res, 400, { error: 'Select at least one participant.' });
        const expense = {
          id: randomUUID(), title: String(input.title).trim(), amount: Math.round(amount * 100) / 100,
          paidBy: input.paidBy, participants, date: input.date || new Date().toISOString().slice(0,10)
        };
        trip.expenses.unshift(expense); saveTrips(trips);
        return send(res, 201, expense);
      }
      if (match[2] && req.method === 'DELETE') {
        trip.expenses = trip.expenses.filter(e => e.id !== match[2]); saveTrips(trips);
        return send(res, 200, { success: true });
      }
    }
    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'API route not found.' });
    const file = safeFile(url.pathname);
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'Not found', 'text/plain');
    const ext = path.extname(file);
    const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.json':'application/json' };
    send(res, 200, fs.readFileSync(file), types[ext] || 'application/octet-stream');
  } catch (err) {
    send(res, 400, { error: err.message || 'Something went wrong.' });
  }
});
server.listen(PORT, () => console.log(`TripTally is running at http://localhost:${PORT}`));
