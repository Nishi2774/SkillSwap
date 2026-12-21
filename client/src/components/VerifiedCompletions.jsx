import { useEffect, useState } from 'react';
import { verifiedCompletionsApi, listFrom } from '../services/api';
import StarRating from './StarRating';
import EmptyState from './EmptyState';
import Skeleton from './Skeleton';
import { CompensationBadge, orgNameOf } from './ChallengeBadges';

// Organisation-verified challenge completions on a student profile.
// Distinct from peer reviews: an organisation confirmed this work happened.
export default function VerifiedCompletions({ studentId }) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    let live = true;
    verifiedCompletionsApi.forStudent(studentId)
      .then((d) => { if (live) setItems(listFrom(d, 'completions', 'verifiedCompletions', 'items')); })
      .catch(() => { if (live) setItems([]); });
    return () => { live = false; };
  }, [studentId]);
  return (
    <section className="verified-completions">
      <h2>🏅 Verified organisation work {items ? `(${items.length})` : ''}</h2>
      {items === null ? <Skeleton rows={2} label="Loading verified work…" />
        : items.length === 0 ? (
          <EmptyState icon="🏢" title="No verified organisation work yet"
            message="Completed organisation challenges — confirmed by the organisation — will appear here." />
        ) : items.map((c, i) => (
          <article className="card verified-completion-card" key={c._id || i}>
            <div className="row-between align-center wrap">
              <strong>{c.challenge?.title || c.challengeTitle || 'Organisation challenge'}</strong>
              {c.compensation && <CompensationBadge compensation={c.compensation} />}
            </div>
            <p className="small">
              <span className="org-badge org-badge-verified">✓ Verified by {orgNameOf(c.organisation ? { organisation: c.organisation } : c)}</span>
              {c.role && <span className="muted"> · Role: {c.role}</span>}
              {c.completedAt && (
                <span className="muted"> · {new Date(c.completedAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>
              )}
            </p>
            {typeof c.rating === 'number' && c.rating > 0 && <StarRating value={c.rating} />}
            {c.feedback && <p>“{c.feedback}”</p>}
            {c.skills?.length > 0 && (
              <div className="skill-tags">
                {c.skills.map((s) => <span className="skill-tag offer" key={s}>{s}</span>)}
              </div>
            )}
          </article>
        ))}
    </section>
  );
}
