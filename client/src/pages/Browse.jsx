import { useCallback, useEffect, useState } from 'react';
import { usersApi, CATEGORIES } from '../services/api';
import { useAuth } from '../context/AuthContext';
import UserCard from '../components/UserCard';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';

// Discover: find complementary students. A Perfect Swap teaches both ways.
export default function Browse() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('match');
  const [minMatch, setMinMatch] = useState(0);
  const [perfectSwapOnly, setPerfectSwapOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await usersApi.browse({
        search, category, sort, minMatch, page, limit: 9, perfectSwap: perfectSwapOnly,
      });
      setStudents(d.users); setPages(d.pages); setTotal(d.total);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [search, category, sort, minMatch, page, perfectSwapOnly]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => {
    usersApi.recommendations(3)
      .then((d) => setRecommended(
        [...(d.users || [])].sort((a, b) => Number(Boolean(b.isPerfectSwap)) - Number(Boolean(a.isPerfectSwap)))))
      .catch(() => setRecommended([]));
  }, []);

  const resetPage = (fn) => (e) => { fn(e.target.value); setPage(1); };
  const perfectCount = recommended.filter((s) => s.isPerfectSwap).length;
  const clearFilters = () => {
    setSearch(''); setCategory(''); setMinMatch(0); setPerfectSwapOnly(false); setPage(1);
  };

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Discover students</h1>
          <p className="muted">
            Ranked by how well their skills complement yours — what they can teach,
            what they want to learn, and whether you can teach each other.
          </p>
        </div>
        <span className="pill">{total} student{total === 1 ? '' : 's'} found</span>
      </div>

      {recommended.length > 0 && (
        <section className="recommended">
          <h2>
            ⭐ Recommended swap partners for you
            {perfectCount > 0 && (
              <span className="perfect-swap-badge inline-badge">
                ⇄ {perfectCount} Perfect Swap{perfectCount === 1 ? '' : 's'}
              </span>
            )}
          </h2>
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
            <option value="perfectSwap">Perfect swaps first</option>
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
        <label className={`chip chip-toggle ${perfectSwapOnly ? 'active' : ''}`}>
          <input
            type="checkbox"
            checked={perfectSwapOnly}
            onChange={(e) => { setPerfectSwapOnly(e.target.checked); setPage(1); }}
          />
          ⇄ Perfect swaps only
        </label>
        {['', ...CATEGORIES].map((c) => (
          <button key={c || 'all'} className={`chip ${category === c ? 'active' : ''}`}
            onClick={() => { setCategory(c); setPage(1); }}>{c || 'All'}</button>
        ))}
      </div>
      {perfectSwapOnly && (
        <p className="muted small" role="status">
          Showing only students you can teach <em>and</em> learn from — a two-way exchange.
        </p>
      )}

      {error && <p className="form-error">{error}</p>}
      {loading ? <Skeleton rows={3} label="Finding your matches…" />
        : students.length === 0 ? (
          <div className="card"><EmptyState icon="🔍"
            title={perfectSwapOnly ? 'No Perfect Swaps yet' : 'No students match those filters'}
            message={perfectSwapOnly
              ? 'No student currently teaches what you want and wants what you teach. Add more skills to your profile, or turn off Perfect swaps only.'
              : 'Try a different skill or category, or lower the minimum match.'}
            actionLabel="Clear all filters"
            onAction={clearFilters} /></div>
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
