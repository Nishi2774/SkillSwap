import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { connectSocket, disconnectSocket } from '../services/socket';
import { notificationsApi, chatApi } from '../services/api';

export const SocketContext = createContext({ onlineIds:new Set(), unreadNotifications:0, unreadMessages:0,
  refreshCounts:()=>{}, setUnreadNotifications:()=>{}, setUnreadMessages:()=>{} });

// Owns the real-time connection: presence, unread badges, live toasts.
export function SocketProvider({ children }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [onlineIds, setOnlineIds] = useState(new Set());
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const refreshCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [n, c] = await Promise.all([notificationsApi.list(1,1), chatApi.conversations()]);
      setUnreadNotifications(n.unreadCount || 0);
      setUnreadMessages(c.totalUnread || 0);
    } catch { /* badges are best-effort */ }
  }, [user]);

  useEffect(() => {
    if (!user) { disconnectSocket(); setOnlineIds(new Set()); return undefined; }
    const socket = connectSocket();
    refreshCounts();
    if (!socket) return undefined;
    const onList = (ids) => setOnlineIds(new Set(ids.map(String)));
    const onPresence = ({ userId, online }) => setOnlineIds((prev) => {
      const next = new Set(prev);
      if (online) next.add(String(userId)); else next.delete(String(userId));
      return next;
    });
    const onNotification = (n) => {
      setUnreadNotifications((c) => c + 1);
      if (n.type !== 'new_message') toast(n.title);
    };
    const onMessage = (m) => {
      if (String(m.recipient) === String(user._id)) setUnreadMessages((c) => c + 1);
    };
    socket.on('presence:list', onList);
    socket.on('presence:update', onPresence);
    socket.on('notification:new', onNotification);
    socket.on('message:new', onMessage);
    return () => {
      socket.off('presence:list', onList);
      socket.off('presence:update', onPresence);
      socket.off('notification:new', onNotification);
      socket.off('message:new', onMessage);
    };
  }, [user, refreshCounts, toast]);

  return (
    <SocketContext.Provider value={{ onlineIds, unreadNotifications, unreadMessages,
      refreshCounts, setUnreadNotifications, setUnreadMessages }}>
      {children}
    </SocketContext.Provider>
  );
}
export const useSocket = () => useContext(SocketContext);
