import { useCallback, useEffect, useState } from 'react';
import { usersApi, CATEGORIES } from '../services/api';
import { useAuth } from '../context/AuthContext';
import UserCard from '../components/UserCard';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

export default function Browse() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('match');
  const [minMatch, setMinMatch] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await usersApi.browse({ search, category, sort, minMatch, page, limit:9 });
      setStudents(d.users); setPages(d.pages); setTotal(d.total);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [search, category, sort, minMatch, page]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => {
    usersApi.recommendations(3).then((d) => setRecommended(d.users)).catch(() => setRecommended([]));
  }, []);

  const resetPage = (fn) => (e) => { fn(e.target.value); setPage(1); };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Explore students</h1>
          <p className="muted">Ranked by how well their skills complement yours.</p>
        </div>
        <span className="pill">{total} student{total === 1 ? '' : 's'} found</span>
      </div>

      {recommended.length > 0 && (
        <section className="recommended">
          <h2>⭐ Recommended partners for you</h2>
          <div className="card-grid">
            {recommended.map((s) => <UserCard key={s._id} student={s} currentUser={user} />)}
          </div>
        </section>
      )}

      <section className="card filter-bar" aria-label="Search and filters">
        <label className="filter-search">Search
          <input value={search} onChange={resetPage(setSearch)} placeholder="Name, college or skill…" />
        </label>
        <label>Category
          <select value={category} onChange={resetPage(setCategory)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Sort by
          <select value={sort} onChange={resetPage(setSort)}>
            <option value="match">Best match</option>
            <option value="rating">Highest rated</option>
            <option value="newest">Newest</option>
          </select>
        </label>
        <label>Minimum match
          <select value={minMatch} onChange={(e) => { setMinMatch(Number(e.target.value)); setPage(1); }}>
            <option value={0}>Any</option><option value={25}>25%+</option>
            <option value={50}>50%+</option><option value={75}>75%+</option>
          </select>
        </label>
      </section>
      <div className="chip-row" aria-label="Category quick filters">
        {['', ...CATEGORIES].map((c) => (
          <button key={c || 'all'} className={`chip ${category === c ? 'active' : ''}`}
            onClick={() => { setCategory(c); setPage(1); }}>{c || 'All'}</button>
        ))}
      </div>

      {error && <p className="form-error">{error}</p>}
      {loading ? <Skeleton rows={3} label="Finding your matches…" />
        : students.length === 0 ? (
          <div className="card"><EmptyState icon="🔍" title="No students match those filters"
            message="Try a different skill or category, or lower the minimum match."
            actionLabel="Clear all filters"
            onAction={() => { setSearch(''); setCategory(''); setMinMatch(0); setPage(1); }} /></div>
        ) : (
          <div className="card-grid">
            {students.map((s) => <UserCard key={s._id} student={s} currentUser={user} />)}
          </div>
        )}

      {pages > 1 && (
        <nav className="pagination" aria-label="Browse pages">
          <button className="btn btn-ghost btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-ghost btn-small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </nav>
      )}
    </main>
  );
}
