import { io } from 'socket.io-client';
import { API_BASE_URL } from './api';

let socketInstance = null;

/**
 * Trả về instance Socket.IO dùng chung cho module CSKH realtime.
 */
export const getSupportSocket = () => {
  if (!socketInstance) {
    socketInstance = io(API_BASE_URL, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
  }
  return socketInstance;
};

export const joinCustomerSupportRoom = (sessionToken) => {
  const socket = getSupportSocket();
  const token = localStorage.getItem('token');
  socket.emit('support:join_customer', { sessionToken, token });
};

export const joinStaffSupportRoom = () => {
  const socket = getSupportSocket();
  const token = localStorage.getItem('token');
  socket.emit('support:join_staff', { token });
};

export const joinConversationRoom = (conversationId) => {
  if (!conversationId) return;
  const socket = getSupportSocket();
  const token = localStorage.getItem('token');
  socket.emit('support:join_conversation', { conversationId, token });
};

export const leaveConversationRoom = (conversationId) => {
  if (!conversationId) return;
  const socket = getSupportSocket();
  socket.emit('support:leave_conversation', { conversationId });
};
