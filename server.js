const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 16 * 1024,
  pingInterval: 25000,
  pingTimeout: 20000
});

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS_PER_ROOM = 2;
const MAX_NAME_LENGTH = 18;
const MAX_ROOM_LENGTH = 24;
const rooms = new Map();

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');

  const blocked = /^\/(?:server\.js|package(?:-lock)?\.json|node_modules(?:\/|$)|\.git(?:\/|$))/i;
  if (blocked.test(req.path)) {
    return res.sendStatus(404);
  }
  next();
});

// The project currently keeps index.html and browser assets at the repository root.
// Explicitly deny server/dependency files; dotfiles are never served.
app.use(express.static(path.join(__dirname), {
  dotfiles: 'deny',
  index: 'index.html',
  etag: true,
  maxAge: '1h'
}));

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength);
}

function validRoom(value) {
  return typeof value === 'string' &&
    value.length >= 4 &&
    value.length <= MAX_ROOM_LENGTH &&
    /^[a-zA-Z0-9_-]+$/.test(value);
}

function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function leaveCurrentRoom(socket) {
  const room = socket.data.room;
  if (!room) return;

  const members = rooms.get(room);
  if (members) {
    const player = members.get(socket.id);
    members.delete(socket.id);
    socket.to(room).emit('playerLeft', {
      id: socket.id,
      name: player ? player.name : socket.data.name
    });
    if (members.size === 0) rooms.delete(room);
  }

  socket.leave(room);
  socket.data.room = null;
}

function allowEvent(socket, event, limit, windowMs) {
  const now = Date.now();
  const previous = socket.data.rateLimits?.[event];
  if (!previous || now - previous.startedAt >= windowMs) {
    socket.data.rateLimits = socket.data.rateLimits || {};
    socket.data.rateLimits[event] = { startedAt: now, count: 1 };
    return true;
  }
  previous.count += 1;
  return previous.count <= limit;
}

io.on('connection', socket => {
  socket.data.rateLimits = {};

  socket.on('join', payload => {
    if (!allowEvent(socket, 'join', 5, 10000)) {
      socket.emit('joinError', { message: 'Too many join attempts. Please wait.' });
      return;
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      socket.emit('joinError', { message: 'Invalid join details.' });
      return;
    }

    const name = cleanText(payload.name, MAX_NAME_LENGTH);
    const room = typeof payload.room === 'string' ? payload.room.trim().toUpperCase() : '';

    if (!name || !validRoom(room)) {
      socket.emit('joinError', { message: 'Enter a name and a room code (4–24 letters or numbers).' });
      return;
    }

    // Joining again on the same connection first removes its previous player entry.
    leaveCurrentRoom(socket);

    if (!rooms.has(room)) rooms.set(room, new Map());
    const members = rooms.get(room);

    if (members.size >= MAX_PLAYERS_PER_ROOM) {
      if (members.size === 0) rooms.delete(room);
      socket.emit('joinError', { message: 'This room is full. Dreamland is limited to two players.' });
      return;
    }

    socket.data.room = room;
    socket.data.name = name;
    socket.join(room);

    const player = {
      id: socket.id,
      name,
      x: 0,
      y: 0,
      z: 0,
      rot: 0
    };

    members.set(socket.id, player);
    socket.emit('joined', {
      id: socket.id,
      players: Array.from(members.values())
    });
    socket.to(room).emit('playerJoined', {
      id: socket.id,
      name,
      x: player.x,
      y: player.y,
      z: player.z,
      rot: player.rot
    });
  });

  socket.on('move', payload => {
    if (!socket.data.room || !allowEvent(socket, 'move', 30, 1000)) return;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;

    const members = rooms.get(socket.data.room);
    const player = members && members.get(socket.id);
    if (!player) return;

    const x = finiteNumber(payload.x, NaN);
    const y = finiteNumber(payload.y, NaN);
    const z = finiteNumber(payload.z, NaN);
    const rot = finiteNumber(payload.rot, NaN);
    if (![x, y, z, rot].every(Number.isFinite)) return;

    player.x = Math.max(-55, Math.min(55, x));
    player.y = Math.max(0, Math.min(12, y));
    player.z = Math.max(-48, Math.min(48, z));
    player.rot = Math.max(-Math.PI * 2, Math.min(Math.PI * 2, rot));
    socket.to(socket.data.room).volatile.emit('playerMove', player);
  });

  socket.on('chat', payload => {
    if (!socket.data.room || !allowEvent(socket, 'chat', 5, 5000)) return;
    const text = cleanText(payload, 120);
    if (!text) return;
    io.to(socket.data.room).emit('chat', {
      name: socket.data.name,
      text
    });
  });

  socket.on('ride', payload => {
    if (!socket.data.room || !allowEvent(socket, 'ride', 3, 5000)) return;
    const ride = cleanText(payload, 30);
    if (!ride) return;
    socket.to(socket.data.room).emit('ride', {
      name: socket.data.name,
      ride
    });
  });

  socket.on('disconnect', () => leaveCurrentRoom(socket));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('Dreamland server listening on port ' + PORT);
});
