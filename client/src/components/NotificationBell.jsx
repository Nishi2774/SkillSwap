import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { notificationsApi } from '../services/api';
import { useSocket } from '../context/SocketContext';

// Bell with unread badge + dropdown preview; full history lives on /notifications.
export default function NotificationBell() {
  const { unreadNotifications, setUnreadNotifications, refreshCounts } = useSocket();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try { const d = await notificationsApi.list(1, 8); setItems(d.notifications); } catch { setItems([]); }
    }
  };
  const openItem = async (n) => {
    setOpen(false);
    if (!n.isRead) {
      try { await notificationsApi.markRead(n._id); setUnreadNotifications((c) => Math.max(0, c - 1)); } catch { /* ignore */ }
    }
    navigate(n.link || '/notifications');
  };
  const markAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setItems((list) => list.map((n) => ({ ...n, isRead:true })));
      setUnreadNotifications(0);
      refreshCounts();
    } catch { /* ignore */ }
  };

  return (
    <div className="bell-wrap" ref={ref}>
      <button className="icon-btn" onClick={toggle} aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}>
        <span aria-hidden="true">🔔</span>
        {unreadNotifications > 0 && <span className="count-badge">{unreadNotifications}</span>}
      </button>
      {open && (
        <div className="bell-dropdown">
          <div className="bell-head">
            <strong>Notifications</strong>
            <button className="link-btn" onClick={markAll}>Mark all read</button>
          </div>
          {items.length === 0 && <p className="muted small pad">No notifications yet.</p>}
          {items.map((n) => (
            <button key={n._id} className={`bell-item ${n.isRead ? '' : 'unread'}`} onClick={() => openItem(n)}>
              <span>{n.title}</span>
              <small>{new Date(n.createdAt).toLocaleString()}</small>
            </button>
          ))}
          <Link className="bell-footer" to="/notifications" onClick={() => setOpen(false)}>View all notifications</Link>
        </div>
      )}
    </div>
  );
}
