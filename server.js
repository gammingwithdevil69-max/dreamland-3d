const express = require('express'), http = require('http'), path = require('path');
const { Server } = require('socket.io');
const app = express(), server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 4096 });

// Serve only the game's public files.
app.get(['/', '/index.html'], (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.use('/src', express.static(path.join(__dirname, 'src')));
app.use('/vendor', express.static(path.join(__dirname, 'node_modules/three/build')));

const rooms = new Map();
const text = (v, max, fallback = '') => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max) : '') || fallback;
const num = (v, limit) => (Number.isFinite(v) ? Math.max(-limit, Math.min(limit, v)) : 0);

io.on('connection', s => {
  console.log('[socket] connected', s.id, 'transport=' + s.conn.transport.name);
  s.conn.on('upgrade', transport => console.log('[socket] upgraded', s.id, transport.name));
  s.on('error', err => console.error('[socket] socket error', s.id, err?.message || err));
  // Per-connection rate limit: max `count` events of a kind in each window.
  const hits = {};
  const allow = (kind, count, ms) => {
    const now = Date.now(), h = hits[kind];
    if (!h || now - h.start >= ms) { hits[kind] = { start: now, n: 1 }; return true; }
    return ++h.n <= count;
  };
  const leave = () => {
    const { room, name } = s.data || {};
    if (room) {
      const m = rooms.get(room);
      if (m) {
        m.delete(s.id);
        if (!m.size) rooms.delete(room);
        else {
          for (const p of m.values()) p.waitingRide = '';
          s.to(room).emit('playerLeft', { id: s.id, name });
        }
      }
      s.leave(room);
    }
    s.data = {};
  };

  s.on('join', p => {
    if (!allow('join', 5, 10000)) return;
    p = p && typeof p === 'object' ? p : {};
    const room = text(p.room, 16, 'SHIVUU2027').toUpperCase(), name = text(p.name, 18, 'Player');
    if (!/^[A-Z0-9_-]{3,16}$/.test(room)) { s.emit('invalidRoom'); return; }
    leave();
    s.data = { room, name };
    if (!rooms.has(room)) rooms.set(room, new Map());
    const m = rooms.get(room);
    if (m.size >= 2) { s.data = {}; s.emit('full'); return; }
    m.set(s.id, { id: s.id, name, x: 0, y: 0, z: 0, rot: 0 });
    s.join(room);
    console.log('[socket] joined room', room, 'player=' + name, 'count=' + m.size);
    s.emit('joined', { id: s.id, players: [...m.values()] });
    s.to(room).emit('playerJoined', { id: s.id, name });
  });

  s.on('move', p => {
    const v = rooms.get(s.data.room)?.get(s.id);
    if (!v || !p || typeof p !== 'object' || !allow('move', 30, 1000)) return;
    Object.assign(v, { x: num(p.x, 55), y: Math.max(0, num(p.y, 20)), z: num(p.z, 48), rot: num(p.rot, 7) });
    s.to(s.data.room).volatile.emit('playerMove', v);
  });

  s.on('chat', t => {
    const msg = text(t, 120);
    if (msg && s.data.room && allow('chat', 5, 5000)) io.to(s.data.room).emit('chat', { name: s.data.name, text: msg });
  });

  s.on('ride', payload => {
    if (!s.data.room || !allow('ride', 8, 5000) || !payload || typeof payload !== 'object') return;
    const ride = text(payload.ride, 16);
    const stations = { ferris: [-19, -17], coaster: [18, -18], carousel: [0, 20] };
    if (!stations[ride]) return;
    const room = rooms.get(s.data.room);
    const player = room?.get(s.id);
    if (!player) return;
    const [sx, sz] = stations[ride];
    if (Math.hypot(player.x - sx, player.z - sz) > 12) {
      s.emit('rideTooFar', { ride });
      return;
    }
    player.waitingRide = ride;
    const riders = [...room.values()].filter(p => p.waitingRide === ride);
    if (riders.length < 2) {
      s.emit('rideWaiting', { ride, count: riders.length });
      return;
    }
    const ids = riders.slice(0, 2).map(p => p.id);
    for (const p of room.values()) p.waitingRide = '';
    io.to(s.data.room).emit('rideStart', { ride, ids, startedAt: Date.now() });
  });

  s.on('disconnect', reason => { console.log('[socket] disconnected', s.id, reason); leave(); });
});

server.listen(process.env.PORT || 3000);
