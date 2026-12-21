const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

// Socket.IO layer: JWT-authenticated handshake, presence tracking, and a small
// registry so REST controllers/services can push real-time events to a user.
let io = null;
const onlineUsers = new Map(); // userId -> Set<socketId>

const isOnline = (userId) => onlineUsers.has(String(userId));
const onlineUserIds = () => [...onlineUsers.keys()];

const emitToUser = (userId, event, payload) => {
  if (io) io.to(`user:${userId}`).emit(event, payload);
};

const initSocket = (httpServer) => {
  const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim().replace(/\/$/, ''));
  io = new Server(httpServer, { cors: { origin: origins, credentials: true } });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || '';
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = String(decoded.id);
      return next();
    } catch {
      return next(new Error('Not authorised, token invalid or expired'));
    }
  });

  io.on('connection', (socket) => {
    const { userId } = socket;
    socket.join(`user:${userId}`);
    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);
    socket.emit('presence:list', onlineUserIds());
    io.emit('presence:update', { userId, online: true });

    // Chat send/read are wired in services/chatService via registerChatHandlers
    // to avoid a circular require (chat service needs emitToUser from here).
    require('./services/chatService').registerChatHandlers(socket);

    socket.on('typing', ({ to, isTyping }) => {
      if (to) emitToUser(to, 'typing', { from: userId, isTyping: Boolean(isTyping) });
    });

    socket.on('disconnect', () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (!sockets.size) {
          onlineUsers.delete(userId);
          io.emit('presence:update', { userId, online: false });
        }
      }
    });
  });
  return io;
};

module.exports = { initSocket, emitToUser, isOnline, onlineUserIds, getIO: () => io };
