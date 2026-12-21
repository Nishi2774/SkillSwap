import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usersApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import EmptyState from '../components/EmptyState';
import Skeleton from '../components/Skeleton';
import StarRating from '../components/StarRating';

// My Outcomes: the verified record a student builds by exchanging first —
// sessions, hours, projects, endorsements and milestones. Student-only page
// backed by GET /api/users/me/outcomes (rendered defensively).
const SUMMARY_CARDS = [
  ['sessionsCompleted', 'Sessions completed', '📅'],
  ['hoursTaught', 'Hours taught', '🎓'],
  ['hoursLearned', 'Hours learned', '📚'],
  ['exchangesCompleted', 'Exchanges completed', '⇄'],
  ['projectsJoined', 'Projects joined', '🛠️'],
  ['projectsCompleted', 'Projects built', '🏗️'],
  ['portfolioItems', 'Portfolio pieces', '🏆'],
  ['endorsementsReceived', 'Endorsements received', '🤝'],
  ['verifiedRecords', 'Verified experience records', '✓'],
  ['creditsEarned', 'Credits earned', '🪙'],
  ['creditsSpent', 'Credits spent', '🪙'],
  ['creditsBalance', 'Credit balance', '👛'],
];

export function OutcomesSummaryCards({ summary }) {
  const s = summary || {};
  return (
    <section className="stats-grid" aria-label="Your outcomes summary">
      {SUMMARY_CARDS.map(([key, label, icon]) => (
        <article className="card stat-card" key={key}>
          <span className="stat-icon" aria-hidden="true">{icon}</span>
          <strong>{s[key] ?? 0}</strong>
          <span className="muted small">{label}</span>
        </article>
      ))}
      {typeof s.exchangeBalanceHours === 'number' && (
        <article className="card stat-card">
          <span className="stat-icon" aria-hidden="true">⚖️</span>
          <strong>{s.exchangeBalanceHours > 0 ? `+${s.exchangeBalanceHours}` : s.exchangeBalanceHours}h</strong>
          <span className="muted small">
            Exchange balance ({s.exchangeBalanceHours >= 0 ? 'taught more' : 'learned more'})
          </span>
        </article>
      )}
    </section>
  );
}

export default function Outcomes() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    usersApi.outcomes()
      .then((d) => setData(d.outcomes || d))
      .catch((err) => { setError(err.message); toast(err.message, 'error'); });
  }, [toast]);

  if (!data && !error) {
    return (
      <main className="page">
        <h1>My Outcomes</h1>
        <Skeleton rows={3} label="Loading your outcomes…" />
      </main>
    );
  }
  const summary = data?.summary || {};
  const skillsLearning = data?.skillsLearning || [];
  const skillsTeaching = data?.skillsTeaching || [];
  const timeline = data?.timeline || [];
  const hasAnything = (summary.sessionsCompleted || 0) > 0
    || skillsLearning.length > 0 || skillsTeaching.length > 0 || timeline.length > 0;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>My Outcomes</h1>
          <p className="muted">
            Your verified learning record — built by exchanging skills with other
            students, then building projects together.
          </p>
        </div>
        <Link className="btn btn-primary" to="/browse">Find your next swap</Link>
      </div>

      {error && <p className="form-error">{error}</p>}
      <OutcomesSummaryCards summary={summary} />

      {!hasAnything && (
        <div className="card">
          <EmptyState icon="🌱" title="Your outcomes start with one swap"
            message="Discover a student whose skills complement yours, exchange a session, and your verified record starts growing here."
            actionLabel="Discover students" actionTo="/browse" />
        </div>
      )}

      <section className="card section-gap" aria-labelledby="learning-heading">
        <h2 id="learning-heading">Skills I am learning</h2>
        {skillsLearning.length === 0 ? (
          <EmptyState icon="📚" title="No learning sessions yet"
            message="Find a student who teaches what you want to learn and book your first session."
            actionLabel="Discover students" actionTo="/browse" />
        ) : skillsLearning.map((row) => (
          <article className="review-row" key={row.skill}>
            <div className="grow">
              <strong>{row.skill}</strong>
              <p className="muted small">
                {row.sessions ?? 0} session{(row.sessions ?? 0) === 1 ? '' : 's'} · {row.hours ?? 0}h learned
                {row.goalsTotal > 0 && <> · goals {row.goalsDone ?? 0}/{row.goalsTotal}</>}
              </p>
              {row.goalsTotal > 0 && (
                <div className="progress" aria-label={`${row.skill} goals progress`}>
                  <span style={{ width: `${Math.min(100, ((row.goalsDone ?? 0) / row.goalsTotal) * 100)}%` }} />
                </div>
              )}
            </div>
          </article>
        ))}
      </section>

      <section className="card section-gap" aria-labelledby="teaching-heading">
        <h2 id="teaching-heading">Skills I am teaching</h2>
        {skillsTeaching.length === 0 ? (
          <EmptyState icon="🎓" title="No teaching sessions yet"
            message="List what you can teach on your profile — teaching earns credits and verified experience."
            actionLabel="Update my profile" actionTo="/profile" />
        ) : skillsTeaching.map((row) => (
          <article className="review-row" key={row.skill}>
            <div className="grow">
              <strong>{row.skill}</strong>
              <p className="muted small">
                {row.learners ?? 0} learner{(row.learners ?? 0) === 1 ? '' : 's'} · {row.hours ?? 0}h taught
              </p>
            </div>
            {typeof row.averageRating === 'number' && row.averageRating > 0 && (
              <StarRating value={row.averageRating} count={row.learners ?? 0} />
            )}
          </article>
        ))}
      </section>

      <section className="card section-gap" aria-labelledby="timeline-heading">
        <h2 id="timeline-heading">Verified milestones</h2>
        {timeline.length === 0 ? (
          <EmptyState icon="✓" title="No verified milestones yet"
            message="Completed sessions, finished projects and endorsements will appear here as verified experience."
            actionLabel="Go to Sessions" actionTo="/sessions" />
        ) : (
          <ol className="timeline">
            {timeline.map((item, i) => (
              <li key={`${item.type || 'milestone'}-${item.date || i}-${i}`} className="timeline-item">
                <span className="timeline-dot" aria-hidden="true">✓</span>
                <div>
                  <strong>{item.title}</strong>
                  {item.description && <p className="muted small">{item.description}</p>}
                  {item.date && (
                    <p className="muted small">{new Date(item.date).toLocaleDateString('en-IN')}</p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <div className="row-gap">
          <Link className="btn btn-ghost btn-small" to="/projects">Build a project together</Link>
          <Link className="btn btn-ghost btn-small" to="/wallet">View credit wallet</Link>
        </div>
      </section>
    </main>
  );
}
