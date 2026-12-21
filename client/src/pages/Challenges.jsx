import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { challengesApi, CATEGORIES, listFrom } from '../services/api';
import { useAuth } from '../context/AuthContext';
import ChallengeCard from '../components/ChallengeCard';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

export default function Challenges() {
  const { user } = useAuth();
  const role = user?.role || 'student';
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState({
    search: '', skill: '', category: '', compensationType: '', mode: '', city: '', eligibility: '',
  });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await challengesApi.list({ ...filters, page, limit: 12 });
      setItems(listFrom(d, 'challenges', 'items'));
      const meta = d?.pagination || d || {};
      setPages(meta.pages || meta.totalPages || 1);
      setTotal(typeof meta.total === 'number' ? meta.total : null);
    } catch (err) { setError(err.message); setItems([]); }
    finally { setLoading(false); }
  }, [filters, page]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const set = (field) => (e) => { setFilters({ ...filters, [field]: e.target.value }); setPage(1); };
  const clear = () => {
    setFilters({ search: '', skill: '', category: '', compensationType: '', mode: '', city: '', eligibility: '' });
    setPage(1);
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Opportunities · optional extension</p>
          <h1>Organisation challenges</h1>
          <p className="muted">
            Real-world problems from verified small businesses, startups and NGOs — an
            extension of the student exchange community, for teams ready to apply what
            they have learned together. Compensation and terms are stated up front on
            every challenge.
          </p>
        </div>
        <div className="row-gap wrap">
          {total !== null && <span className="pill">{total} challenge{total === 1 ? '' : 's'}</span>}
          <Link className="btn btn-ghost" to="/organisations">Browse organisations</Link>
          {role === 'student' && <Link className="btn btn-primary" to="/my-applications">My applications</Link>}
          {role === 'organisation' && <Link className="btn btn-primary" to="/organisation">My challenges</Link>}
        </div>
      </div>

      <section className="card filter-bar filter-bar-wide" aria-label="Search and filters">
        <label>Search
          <input value={filters.search} onChange={set('search')} placeholder="Title, problem or organisation…" />
        </label>
        <label>Skill
          <input value={filters.skill} onChange={set('skill')} placeholder="e.g. React" />
        </label>
        <label>Category
          <select value={filters.category} onChange={set('category')}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Compensation
          <select value={filters.compensationType} onChange={set('compensationType')}>
            <option value="">Any compensation</option>
            <option value="paid">Paid</option>
            <option value="credit-based">Skill credits</option>
            <option value="unpaid">Unpaid · volunteer/learning</option>
          </select>
        </label>
        <label>Mode
          <select value={filters.mode} onChange={set('mode')}>
            <option value="">Any mode</option>
            <option value="remote">Remote</option>
            <option value="on-site">On-site</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </label>
        <label>City
          <input value={filters.city} onChange={set('city')} placeholder="e.g. Pune" />
        </label>
        <label>Eligibility
          <select value={filters.eligibility} onChange={set('eligibility')}>
            <option value="">All eligibility</option>
            <option value="all">Open to all students</option>
            <option value="pilot-college">Pilot college only</option>
          </select>
        </label>
      </section>

      {error && <p className="form-error">{error}</p>}
      {loading ? <Skeleton rows={3} label="Loading challenges…" />
        : items.length === 0 ? (
          <div className="card">
            <EmptyState icon="🏢" title="No challenges match those filters"
              message="Try clearing filters — new challenges from verified organisations appear here as they publish."
              actionLabel="Clear all filters" onAction={clear} />
          </div>
        ) : (
          <div className="card-grid">
            {items.map((c) => <ChallengeCard key={c._id} challenge={c} />)}
          </div>
        )}

      {pages > 1 && (
        <nav className="pagination" aria-label="Challenge pages">
          <button className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-ghost btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </nav>
      )}
    </main>
  );
}
