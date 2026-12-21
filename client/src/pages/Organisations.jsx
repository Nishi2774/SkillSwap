import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { organisationsApi, ORG_TYPES, listFrom, resolveAvatar } from '../services/api';
import Avatar from '../components/Avatar';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import { OrgVerifiedBadge, orgProfileOf } from '../components/ChallengeBadges';

const typeLabel = (t) => ORG_TYPES.find(([v]) => v === t)?.[1] || t || '';

export default function Organisations() {
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState({ search: '', type: '', city: '', verifiedOnly: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await organisationsApi.list(filters);
      setItems(listFrom(d, 'organisations', 'items'));
    } catch (err) { setError(err.message); setItems([]); }
    finally { setLoading(false); }
  }, [filters]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const set = (field) => (e) => setFilters({ ...filters, [field]: e.target.value });

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Organisations</h1>
          <p className="muted">Verified small businesses, startups and NGOs in the optional Opportunities extension, posting real-world challenges for student teams.</p>
        </div>
        <Link className="btn btn-ghost" to="/challenges">Browse challenges</Link>
      </div>
      <section className="card filter-bar" aria-label="Search and filters">
        <label>Search
          <input value={filters.search} onChange={set('search')} placeholder="Organisation name…" />
        </label>
        <label>Type
          <select value={filters.type} onChange={set('type')}>
            <option value="">All types</option>
            {ORG_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>City
          <input value={filters.city} onChange={set('city')} placeholder="e.g. Pune" />
        </label>
        <label className="checkbox-label filter-checkbox">
          <input type="checkbox" checked={filters.verifiedOnly}
            onChange={(e) => setFilters({ ...filters, verifiedOnly: e.target.checked })} />
          Verified only
        </label>
      </section>
      {error && <p className="form-error">{error}</p>}
      {loading ? <Skeleton rows={3} label="Loading organisations…" />
        : items.length === 0 ? (
          <div className="card">
            <EmptyState icon="🏢" title="No organisations found"
              message="Try a different search, or check back as more organisations get verified." />
          </div>
        ) : (
          <div className="card-grid">
            {items.map((item) => {
              const profile = orgProfileOf(item);
              const name = profile.name || item.name || 'Organisation';
              return (
                <article className="card challenge-card" key={item._id}>
                  <div className="row-gap align-center wrap">
                    {profile.logoUrl
                      ? <img className="org-logo" src={resolveAvatar(profile.logoUrl)} alt={`${name} logo`} />
                      : <Avatar user={{ name }} size={48} />}
                    <div className="grow">
                      <h3>{name}</h3>
                      <p className="muted small">
                        {[typeLabel(profile.type), profile.area, profile.city].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <OrgVerifiedBadge organisation={profile} />
                  </div>
                  {profile.description && <p className="muted clamp-3">{profile.description}</p>}
                  <div className="row-gap wrap">
                    {profile.website && (
                      <a href={profile.website} target="_blank" rel="noreferrer">Website ↗</a>
                    )}
                    <Link to="/challenges">See challenges</Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
    </main>
  );
}
