import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { requestsApi, usersApi, authApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSocket } from '../context/SocketContext';
import Avatar from '../components/Avatar';
import StatusBadge from '../components/StatusBadge';
import UserCard from '../components/UserCard';
import ReviewForm from '../components/ReviewForm';
import StarRating from '../components/StarRating';

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const { unreadMessages, unreadNotifications } = useSocket();
  const [requests, setRequests] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [tab, setTab] = useState('received');
  const [loading, setLoading] = useState(true);
  const [reviewed, setReviewed] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, rec] = await Promise.all([requestsApi.list(), usersApi.recommendations(3)]);
      setRequests(r.requests); setRecommended(rec.users);
    } catch (err) { toast(err.message, 'error'); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const act = async (id, status) => {
    try {
      await requestsApi.updateStatus(id, status);
      toast(`Request ${status}`);
      await load();
      if (status === 'completed') refreshUser().catch(() => {});
    } catch (err) { toast(err.message, 'error'); }
  };
  const resend = async () => {
    try { const d = await authApi.resendVerification(); toast(d.message); }
    catch (err) { toast(err.message, 'error'); }
  };

  const mine = (r) => String(r.from?._id || r.from) === String(user._id);
  const received = requests.filter((r) => !mine(r));
  const sent = requests.filter(mine);
  const shown = tab === 'received' ? received : sent;
  const stats = [
    ['Pending received', received.filter((r) => r.status === 'pending').length, '⏳'],
    ['Active swaps', requests.filter((r) => r.status === 'accepted').length, '⇄'],
    ['Verified completed', user.completedExchangesCount || 0, '✓'],
    ['Unread messages', unreadMessages, '💬'],
    ['Notifications', unreadNotifications, '🔔'],
  ];

  return (
    <main className="page">
      <div className="page-head">
        <div className="row-gap align-center">
          <Avatar user={user} size={54} />
          <div>
            <h1>Hi, {user.name.split(' ')[0]} 👋</h1>
            <p className="muted">{user.college || 'SkillSwap student'} · Profile {user.profileCompletion ?? 0}% complete</p>
          </div>
        </div>
        <Link className="btn btn-primary" to="/browse">Find a swap partner</Link>
      </div>

      {!user.isEmailVerified && (
        <div className="banner" role="status">
          <span>📧 Please verify your email to complete your profile. Check your inbox for the verification link.</span>
          <button className="btn btn-ghost btn-small" onClick={resend}>Resend verification email</button>
        </div>
      )}

      <section className="stats-grid" aria-label="Your SkillSwap statistics">
        {stats.map(([label, value, icon]) => (
          <article className="card stat-card" key={label}>
            <span className="stat-icon" aria-hidden="true">{icon}</span>
            <strong>{value}</strong><span className="muted small">{label}</span>
          </article>
        ))}
        <article className="card stat-card">
          <span className="stat-icon" aria-hidden="true">⭐</span>
          <StarRating value={user.averageRating || 0} count={user.ratingCount || 0} />
          <span className="muted small">Your rating</span>
        </article>
      </section>

      <section className="card progress-card">
        <div className="row-between">
          <strong>Profile completion</strong><span>{user.profileCompletion ?? 0}%</span>
        </div>
        <div className="progress"><span style={{ width:`${user.profileCompletion ?? 0}%` }} /></div>
        <p className="muted small">Add a photo, experience and social links on your <Link to="/profile">profile page</Link> to reach 100%.</p>
      </section>

      {recommended.length > 0 && (
        <section className="recommended">
          <h2>⭐ Recommended partners</h2>
          <div className="card-grid">
            {recommended.map((s) => <UserCard key={s._id} student={s} currentUser={user} />)}
          </div>
        </section>
      )}

      <section className="card">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'received'} className={tab === 'received' ? 'active' : ''}
            onClick={() => setTab('received')}>Received ({received.length})</button>
          <button role="tab" aria-selected={tab === 'sent'} className={tab === 'sent' ? 'active' : ''}
            onClick={() => setTab('sent')}>Sent ({sent.length})</button>
        </div>
        {loading ? <p className="muted">Loading requests…</p>
          : shown.length === 0 ? (
            <div className="empty-state">
              <h3>No {tab} requests yet</h3>
              <p className="muted">{tab === 'sent' ? 'Explore students and propose your first swap.' : 'When students propose a swap, it will appear here.'}</p>
              <Link className="btn btn-primary" to="/browse">Explore students</Link>
            </div>
          ) : shown.map((r) => {
            const other = mine(r) ? r.to : r.from;
            return (
              <article className="request-row" key={r._id}>
                <Avatar user={other} size={48} />
                <div className="request-main">
                  <div className="row-gap align-center wrap">
                    <Link to={`/students/${other._id}`}><strong>{other.name}</strong></Link>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="muted small">
                    {mine(r) ? `You offer ${r.offeredSkill} · want ${r.wantedSkill}`
                             : `They offer ${r.offeredSkill} · want ${r.wantedSkill}`}
                    {' · '}{new Date(r.createdAt).toLocaleDateString()}
                  </p>
                  {r.message && <p className="request-message">“{r.message}”</p>}
                  {r.status === 'completed' && !reviewed[r._id] && (
                    <ReviewForm exchange={r} otherName={other.name}
                      onDone={() => setReviewed((prev) => ({ ...prev, [r._id]:true }))} />
                  )}
                  {r.status === 'completed' && reviewed[r._id] && <p className="muted small">✓ Review submitted</p>}
                </div>
                <div className="request-actions">
                  {r.status === 'pending' && !mine(r) && (
                    <><button className="btn btn-primary btn-small" onClick={() => act(r._id, 'accepted')}>Accept</button>
                      <button className="btn btn-ghost btn-small" onClick={() => act(r._id, 'rejected')}>Reject</button></>
                  )}
                  {r.status === 'pending' && mine(r) && (
                    <button className="btn btn-ghost btn-small" onClick={() => act(r._id, 'cancelled')}>Cancel</button>
                  )}
                  {(r.status === 'accepted' || r.status === 'completed') && (
                    <Link className="btn btn-primary btn-small" to={`/chat?with=${other._id}`}>Chat</Link>
                  )}
                  {r.status === 'accepted' && (
                    <button className="btn btn-ghost btn-small" onClick={() => act(r._id, 'completed')}>Mark complete</button>
                  )}
                </div>
              </article>
            );
          })}
      </section>
    </main>
  );
}
