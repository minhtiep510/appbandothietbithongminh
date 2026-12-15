const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'YOUR_VERY_SECURE_SECRET_KEY_FOR_JWT_12345';

let ioInstance = null;

const decodeTokenSafe = (rawToken) => {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const token = rawToken.startsWith('Bearer ') ? rawToken.slice(7).trim() : rawToken.trim();
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
};

const isStaffOrAdminDecoded = (decoded) => {
  if (!decoded) return false;
  const role = String(decoded.role || '').toLowerCase();
  return role === 'admin' || role === 'staff';
};

const resolveCustomerRoomKey = (sessionToken, token) => {
  const decoded = decodeTokenSafe(token);
  const userId = decoded?.id || decoded?.nameid || decoded?.sub;
  if (userId) {
    return `user_${userId.toString()}`;
  }
  return typeof sessionToken === 'string' && sessionToken.trim() ? sessionToken.trim() : null;
};

/**
 * Khởi tạo Socket.IO server cho module CSKH realtime.
 */
const initSupportSocket = (httpServer) => {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT'],
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('support:join_customer', (payload = {}) => {
      const roomKey = resolveCustomerRoomKey(payload.sessionToken, payload.token);
      if (roomKey) {
        socket.join(`customer:${roomKey}`);
      }
    });

    socket.on('support:join_staff', (payload = {}) => {
      const decoded = decodeTokenSafe(payload.token);
      if (isStaffOrAdminDecoded(decoded)) {
        socket.join('support:staff');
      }
    });

    socket.on('support:join_conversation', (payload = {}) => {
      const decoded = decodeTokenSafe(payload.token);
      if (isStaffOrAdminDecoded(decoded) && payload.conversationId) {
        socket.join(`conv:${payload.conversationId}`);
      }
    });

    socket.on('support:leave_conversation', (payload = {}) => {
      if (payload.conversationId) {
        socket.leave(`conv:${payload.conversationId}`);
      }
    });
  });

  return ioInstance;
};

/**
 * Phát sự kiện cập nhật hội thoại CSKH tới Staff và Khách hàng liên quan.
 */
const emitSupportUpdate = (conversationDto) => {
  if (!ioInstance || !conversationDto) return;

  ioInstance.to('support:staff').emit('support:thread_updated', {
    conversation: conversationDto,
  });

  if (conversationDto.id) {
    ioInstance.to(`conv:${conversationDto.id}`).emit('support:conversation_updated', {
      conversation: conversationDto,
    });
  }

  if (conversationDto.sessionToken) {
    ioInstance.to(`customer:${conversationDto.sessionToken}`).emit('support:session_updated', {
      conversation: conversationDto,
    });
  }
};

module.exports = {
  initSupportSocket,
  emitSupportUpdate,
};
