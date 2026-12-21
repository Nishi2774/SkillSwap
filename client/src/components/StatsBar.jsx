import { useEffect, useState } from 'react';
import { statsApi } from '../services/api';

// Live outcome metrics from /api/stats. Renders nothing until loaded so the
// landing page never shows made-up numbers.
export default function StatsBar({ compact = false }) {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    statsApi.get().then((d) => setStats(d.stats || d)).catch(() => {});
  }, []);
  if (!stats) return null;
  const items = [
    [stats.students, 'students'],
    [stats.successfulExchanges, 'successful exchanges'],
    [stats.completedSessions, 'learning sessions'],
    [stats.learningHours, 'hours learned'],
    [stats.projectsCompleted, 'projects completed'],
    [stats.portfolioItems, 'portfolio pieces'],
    [stats.communities, 'campus communities'],
    [stats.creditsCirculated, 'credits circulated'],
    [typeof stats.organisations === 'number' ? stats.organisations : stats.organisations?.total, 'organisations'],
    [typeof stats.challenges === 'number' ? stats.challenges : stats.challenges?.posted, 'organisation challenges'],
    [stats.teamsFormed, 'challenge teams formed'],
    [stats.verifiedCompletions, 'verified completions'],
  ].filter(([value]) => typeof value === 'number' && (value > 0 || !compact));
  if (!items.length) return null;
  return (
    <section className="card stats-bar" aria-label="Platform outcomes">
      <h2>{compact ? 'Platform outcomes' : 'Real outcomes, not just sign-ups'}</h2>
      <div className="stats-grid">
        {items.map(([value, label]) => (
          <div className="stat-tile" key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
