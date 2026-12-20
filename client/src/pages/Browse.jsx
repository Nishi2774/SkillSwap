import { useCallback, useEffect, useState } from 'react';
import { usersApi, CATEGORIES } from '../services/api';
import UserCard from '../components/UserCard';

export default function Browse() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await usersApi.browse({ search, category });
      setStudents(data.users);
    } catch (err) {
      setError(err.message);
    } finally { setLoading(false); }
  }, [search, category]);

  // Debounce search so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(load, 350);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <main className="page">
      <h1>Browse students</h1>
      <p className="muted">Search by name, college or skill — then propose a swap.</p>
      <div className="filters card">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search skills, e.g. guitar, React, Spanish…" aria-label="Search students" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {loading ? (
        <p className="muted">Loading students…</p>
      ) : students.length === 0 ? (
        <div className="card empty">
          <h3>No students found</h3>
          <p className="muted">Try a different search or category — or invite a friend to join SkillSwap.</p>
        </div>
      ) : (
        <div className="grid">
          {students.map((s) => <UserCard key={s._id} student={s} />)}
        </div>
      )}
    </main>
  );
}
