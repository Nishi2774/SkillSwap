import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { notificationsApi } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

const ICONS = { exchange_request:'⇄', request_accepted:'✅', request_rejected:'✖',
  request_cancelled:'↩', exchange_completed:'🎉', new_message:'💬', new_review:'⭐' };

export default function Notifications() {
  const { setUnreadNotifications, refreshCounts } = useSocket();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await notificationsApi.list(page, 15);
      setItems(d.notifications); setPages(d.pages); setUnread(d.unreadCount);
    } catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }, [page, toast]);
  useEffect(() => { load(); }, [load]);

  const openItem = async (n) => {
    if (!n.isRead) {
      try { await notificationsApi.markRead(n._id); refreshCounts(); } catch { /* ignore */ }
    }
    navigate(n.link || '/dashboard');
  };
  const markAll = async () => {
    try {
      await notificationsApi.markAllRead();
      setItems((list) => list.map((n) => ({ ...n, isRead:true })));
      setUnread(0); setUnreadNotifications(0);
      toast('All notifications marked as read');
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <main className="page narrow-page">
      <div className="page-head">
        <div><h1>Notifications</h1><p className="muted">{unread} unread</p></div>
        <button className="btn btn-ghost" onClick={markAll} disabled={!unread}>Mark all read</button>
      </div>
      {loading ? <Skeleton rows={3} label="Loading notifications…" />
        : items.length === 0 ? (
          <div className="card"><EmptyState icon="🎉" title="All caught up"
            message="Exchange requests, messages and reviews will appear here."
            actionLabel="Discover students" actionTo="/browse" /></div>
        ) : (
          <section className="card notification-list">
            {items.map((n) => (
              <button key={n._id} className={`notification-row ${n.isRead ? '' : 'unread'}`} onClick={() => openItem(n)}>
                <span className="notification-icon" aria-hidden="true">{ICONS[n.type] || '🔔'}</span>
                {n.actor && <Avatar user={n.actor} size={40} />}
                <span className="notification-main">
                  <strong>{n.title}</strong>
                  {n.body && <span className="muted small">{n.body}</span>}
                  <small className="muted">{new Date(n.createdAt).toLocaleString()}</small>
                </span>
                {!n.isRead && <span className="unread-dot" aria-label="Unread" />}
              </button>
            ))}
          </section>
        )}
      {pages > 1 && (
        <nav className="pagination">
          <button className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-ghost btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </nav>
      )}
    </main>
  );
}
