import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { requestsApi } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function Dashboard() {
  const { toast } = useToast();
  const [box, setBox] = useState('received');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await requestsApi.list(box);
      setRequests(data.requests);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [box]);

  useEffect(() => { load(); }, [load]);

  const act = async (id, status) => {
    try {
      await requestsApi.updateStatus(id, status);
      toast(`Request ${status}`);
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <main className="page">
      <h1>Your swap requests</h1>
      <div className="tabs" role="tablist">
        <button className={box === 'received' ? 'tab active' : 'tab'} onClick={() => setBox('received')}>Received</button>
        <button className={box === 'sent' ? 'tab active' : 'tab'} onClick={() => setBox('sent')}>Sent</button>
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {loading ? (
        <p className="muted">Loading requests…</p>
      ) : requests.length === 0 ? (
        <div className="card empty">
          <h3>No {box} requests yet</h3>
          <p className="muted">{box === 'sent' ? 'Find a student and propose your first swap.' : 'When someone wants to swap with you, it will show up here.'}</p>
          <Link to="/browse" className="btn btn-primary">Browse students</Link>
        </div>
      ) : (
        <div className="request-list">
          {requests.map((r) => {
            const other = box === 'received' ? r.from : r.to;
            return (
              <article className="card request-card" key={r._id}>
                <div className="request-main">
                  <h3>{other.name} <span className="muted small">{other.college}</span></h3>
                  <p>
                    {box === 'received'
                      ? <>Offers <strong>{r.offeredSkill}</strong>, wants to learn <strong>{r.wantedSkill}</strong></>
                      : <>You offer <strong>{r.offeredSkill}</strong>, want to learn <strong>{r.wantedSkill}</strong></>}
                  </p>
                  {r.message && <p className="muted">“{r.message}”</p>}
                  <p className="muted small">{new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="request-side">
                  <span className={`status status-${r.status}`}>{r.status}</span>
                  {r.status === 'pending' && box === 'received' && (
                    <div className="form-actions">
                      <button className="btn btn-primary btn-small" onClick={() => act(r._id, 'accepted')}>Accept</button>
                      <button className="btn btn-ghost btn-small" onClick={() => act(r._id, 'rejected')}>Reject</button>
                    </div>
                  )}
                  {r.status === 'pending' && box === 'sent' && (
                    <button className="btn btn-ghost btn-small" onClick={() => act(r._id, 'cancelled')}>Cancel request</button>
                  )}
                  {r.status === 'accepted' && <p className="muted small">Contact: {other.email}</p>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
