const express = require('express'), http = require('http'), path = require('path'), fs = require('fs');
const { Server } = require('socket.io');
const app = express(), server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 4096 });

// Serve only the game's public files.
app.get(['/', '/index.html'], async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const html = await fs.promises.readFile(path.join(__dirname, 'index.html'), 'utf8');
    const configuredHtml = html
      .replace('__POSTHOG_PROJECT_TOKEN_JSON__', JSON.stringify(process.env.POSTHOG_PROJECT_TOKEN || ''))
      .replace('__POSTHOG_HOST_JSON__', JSON.stringify(process.env.POSTHOG_HOST || ''))
      .replaceAll('__SENTRY_DSN_JSON__', JSON.stringify(process.env.SENTRY_DSN || ''));
    res.type('html').send(configuredHtml);
  } catch (error) {
    console.error('Failed to serve DREAMLAND HTML:', error?.message || error);
    res.status(500).send('DREAMLAND could not load. Please refresh and try again.');
  }
});
app.get('/healthz', (req, res) => res.status(200).json({ ok: true, service: 'dreamland-3d' }));
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three/build'), { maxAge: '7d', immutable: true }));
app.use('/src', express.static(path.join(__dirname, 'src'), { maxAge: 0, etag: true }));
app.use('/gallery', express.static(path.join(__dirname, 'gallery'), { maxAge: '1d', etag: true }));

const rooms = new Map();
const pendingCouple = new Map();
const activeCoupleRooms = new Set();
const text = (v, max, fallback = '') => (typeof v === 'string' ? v.trim().slice(0, max) : '') || fallback;
const allowed = (v, list, fallback) => list.includes(v) ? v : fallback;
const color = (v, fallback) => /^#[0-9a-fA-F]{6}$/.test(v || '') ? v : fallback;
const character = v => {
  v = v && typeof v === 'object' ? v : {};
  return {
    skin:color(v.skin,'#f2c29b'), hairColor:color(v.hairColor,'#4a2c20'), eyeColor:color(v.eyeColor,'#3a2418'),
    topColor:color(v.topColor,'#4a6cf7'), bottomColor:color(v.bottomColor,'#34385e'), shoeColor:color(v.shoeColor,'#ff7eb6'),
    accessory:allowed(v.accessory,['None','Glasses','Crown','Flower'],'None'),
    hair:allowed(v.hair,['Spiky','Short','Bob','Long','Curly','Bun','Ponytail','None'],'Spiky'),
    face:allowed(v.face,['Round','Oval','Wide'],'Round'), eyes:allowed(v.eyes,['Normal','Big','Happy'],'Normal'),
    top:allowed(v.top,['Hoodie','T-shirt','Jacket'],'Hoodie'), bottom:allowed(v.bottom,['Pants','Shorts','Skirt'],'Pants')
  };
};
const num = (v, limit) => (Number.isFinite(v) ? Math.max(-limit, Math.min(limit, v)) : 0);

io.on('connection', s => {
  // Per-connection rate limit: max `count` events of a kind in each window.
  const hits = {};
  const allow = (kind, count, ms) => {
    const now = Date.now(), h = hits[kind];
    if (!h || now - h.start >= ms) { hits[kind] = { start: now, n: 1 }; return true; }
    return ++h.n <= count;
  };
  const leave = () => {
    const { room, name } = s.data, m = rooms.get(room);
    if (room && activeCoupleRooms.delete(room)) s.to(room).emit('coupleEnd', { by: s.id });
    for (const [requestId, pending] of pendingCouple) {
      if (pending.from === s.id || pending.to === s.id) pendingCouple.delete(requestId);
    }
    if (!m) return;
    m.delete(s.id);
    s.leave(room);
    s.to(room).emit('playerLeft', { id: s.id, name });
    if (!m.size) rooms.delete(room);
    s.data = {};
  };

  s.on('join', (p, acknowledge) => {
    if (!allow('join', 5, 10000)) return;
    p = p && typeof p === 'object' ? p : {};
    const room = text(p.room, 16, 'SHIVUU2027').toUpperCase(), name = text(p.name, 18, 'Player');
    leave();
    const look = p.look === 'girl' ? 'girl' : 'boy';
    s.data = { room, name };
    if (!rooms.has(room)) rooms.set(room, new Map());
    const m = rooms.get(room);
    if (m.size >= 8) {
      s.data = {};
      s.emit('full');
      if (typeof acknowledge === 'function') acknowledge({ ok: false, message: 'Room is full' });
      return;
    }
    const custom = character(p.character);
    m.set(s.id, { id: s.id, name, look, character: custom, x: 0, y: 0, z: 0, rot: 0 });
    s.join(room);
    const joined = { id: s.id, players: [...m.values()] };
    s.emit('joined', joined);
    // Explicit acknowledgement lets the client report a real join result instead of hanging silently.
    if (typeof acknowledge === 'function') acknowledge({ ok: true, ...joined });
    s.to(room).emit('playerJoined', { id: s.id, name, look, character: custom });
  });

  s.on('move', p => {
    const v = rooms.get(s.data.room)?.get(s.id);
    if (!v || !p || typeof p !== 'object' || !allow('move', 30, 1000)) return;
    Object.assign(v, { x: num(p.x, 55), y: Math.max(0, num(p.y, 20)), z: num(p.z, 48), rot: num(p.rot, 7), sit: p.sit === 1 ? 1 : 0, ride: ['ferris', 'coaster', 'carousel', 'bench', 'coupleswing', 'newyearship'].includes(p.ride) ? p.ride : '' });
    s.to(s.data.room).volatile.emit('playerMove', v);
  });

  s.on('chat', t => {
    const msg = text(t, 120);
    if (msg && s.data.room && allow('chat', 5, 5000)) io.to(s.data.room).emit('chat', { id: s.id, name: s.data.name, text: msg });
  });

  s.on('ride', r => {
    const ride = text(r, 30);
    if (ride && s.data.room && allow('ride', 5, 5000)) s.to(s.data.room).emit('ride', { name: s.data.name, ride });
  });

  s.on('coupleRequest', payload => {
    const kind = payload && ['embrace', 'hands', 'dance'].includes(payload.kind) ? payload.kind : '';
    const targetId = typeof payload?.to === 'string' ? payload.to : '';
    const room = s.data.room;
    const target = io.sockets.sockets.get(targetId);
    if (!kind || !room || activeCoupleRooms.has(room) || !target || target.data.room !== room || targetId === s.id) return;
    // One active proposal per recipient prevents stacked accept dialogs.
    if ([...pendingCouple.values()].some(p => p.to === targetId && p.room === room)) return;
    const requestId = s.id + ':' + Date.now();
    pendingCouple.set(requestId, { from: s.id, to: targetId, room, kind });
    setTimeout(() => pendingCouple.delete(requestId), 30000);
    target.emit('coupleRequest', { requestId, fromId: s.id, fromName: s.data.name, kind });
  });

  s.on('coupleRespond', payload => {
    const requestId = typeof payload?.requestId === 'string' ? payload.requestId : '';
    const pending = pendingCouple.get(requestId);
    if (!pending || pending.to !== s.id || pending.room !== s.data.room) return;
    pendingCouple.delete(requestId);
    const requester = io.sockets.sockets.get(pending.from);
    if (!requester || requester.data.room !== pending.room) return;
    if (payload.accept === true && !activeCoupleRooms.has(pending.room)) {
      activeCoupleRooms.add(pending.room);
      io.to(pending.room).emit('coupleStart', {
        kind: pending.kind, initiatorId: pending.from, accepterId: s.id
      });
    } else {
      requester.emit('coupleDeclined', { kind: pending.kind, by: s.data.name });
    }
  });

  s.on('coupleEnd', () => {
    if (s.data.room) {
      activeCoupleRooms.delete(s.data.room);
      io.to(s.data.room).emit('coupleEnd', { by: s.id });
    }
  });

  s.on('disconnect', leave);
});

server.listen(process.env.PORT || 3000);
