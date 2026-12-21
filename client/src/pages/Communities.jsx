import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { communitiesApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import CommunityCard from '../components/CommunityCard';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

export default function Communities() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [communities, setCommunities] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [mine, setMine] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: '', institution: '', description: '', type: 'campus' });

  const load = useCallback(() => {
    communitiesApi.list({ search, type, mine })
      .then((d) => { setCommunities(d.communities); setLoadError(''); })
      .catch((err) => { setLoadError(err.message); toast(err.message, 'error'); });
  }, [search, type, mine, toast]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const create = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const d = await communitiesApi.create(form);
      toast('Community created — invite your campus to join');
      navigate(`/communities/${d.community._id}`);
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Campus communities</h1>
          <p className="muted">Colleges and clubs organising skill-sharing events and connecting students across institutions.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Close form' : 'Create community'}
        </button>
      </div>

      {showForm && (
        <form className="card auth-card" onSubmit={create}>
          <div className="form-grid">
            <label>Community name<input required minLength={3} maxLength={120} value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Frigga Coding Club" /></label>
            <label>Institution<input maxLength={160} value={form.institution}
              onChange={(e) => setForm({ ...form, institution: e.target.value })}
              placeholder="Your college / university" /></label>
            <label>Type
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="campus">Campus</option>
                <option value="club">Club</option>
                <option value="community">Community</option>
              </select></label>
          </div>
          <label>Description<textarea rows={3} maxLength={1000} value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="What does your community share and organise?" /></label>
          <p className="muted small">
            Verified badges are granted by the SkillSwap team after checking your institution or club.
          </p>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create community'}</button>
        </form>
      )}

      <section className="card filter-bar" aria-label="Community filters">
        <label className="filter-search">Search
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or institution" /></label>
        <label>Type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="campus">Campus</option>
            <option value="club">Club</option>
            <option value="community">Community</option>
          </select></label>
        <label className="checkbox-label">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> My communities
        </label>
      </section>

      {loadError && communities === null ? (
          <EmptyState icon="⚠️" title="Couldn't load communities" message={loadError}
            actionLabel="Try again" onAction={load} />
        ) : communities === null ? <Skeleton rows={3} label="Loading communities…" />
        : communities.length === 0 ? (
          <EmptyState icon="🏫" title="No communities found"
            message="Start one for your campus or club and organise your first skill-sharing event."
            actionLabel="Create community" onAction={() => setShowForm(true)} />
        ) : (
          <div className="card-grid">
            {communities.map((c) => (
              <CommunityCard key={c._id} community={c}
                isMember={c.members.some((m) => String(m.user?._id || m.user) === String(user._id))} />
            ))}
          </div>
        )}
    </main>
  );
}
