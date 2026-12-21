import { io } from 'socket.io-client';
import { SOCKET_URL } from './api';

let socket = null;
// One shared, JWT-authenticated Socket.IO connection per logged-in session.
export const connectSocket = () => {
  const token = localStorage.getItem('skillswap_token');
  if (!token) return null;
  if (socket?.connected) return socket;
  socket = io(SOCKET_URL, { auth:{ token }, transports:['websocket','polling'] });
  return socket;
};
export const getSocket = () => socket;
export const disconnectSocket = () => { socket?.disconnect(); socket = null; };
