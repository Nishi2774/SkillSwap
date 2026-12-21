import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import {
  CompensationBadge, OrgVerifiedBadge, orgProfileOf, orgNameOf, formatDeadline, modeLabel,
} from './ChallengeBadges';

// Challenge summary card. Compensation badge is intentionally first/prominent.
export default function ChallengeCard({ challenge, footer }) {
  const profile = orgProfileOf(challenge);
  const location = challenge.location || {};
  const place = [modeLabel(location.mode), location.area, location.city].filter(Boolean).join(' · ');
  return (
    <article className="card challenge-card">
      <div className="row-between align-center wrap">
        <CompensationBadge compensation={challenge.compensation} />
        <StatusBadge status={challenge.status} />
      </div>
      <h3><Link to={`/challenges/${challenge._id}`}>{challenge.title}</Link></h3>
      <p className="row-gap align-center wrap challenge-org-line">
        <strong>{orgNameOf(challenge)}</strong>
        <OrgVerifiedBadge organisation={profile} />
      </p>
      {challenge.problemDescription && (
        <p className="muted clamp-3">{challenge.problemDescription}</p>
      )}
      {challenge.requiredSkills?.length > 0 && (
        <div className="skill-tags">
          {challenge.requiredSkills.map((s) => <span className="skill-tag offer" key={s}>{s}</span>)}
        </div>
      )}
      <div className="meta-row">
        <span>🗓️ {formatDeadline(challenge.deadline)}</span>
        {place && <span>📍 {place}</span>}
        {challenge.teamSize ? (
          <span>👥 {challenge.teamMembers?.length || 0}/{challenge.teamSize} on team</span>
        ) : null}
        {challenge.category && <span>🏷️ {challenge.category}</span>}
      </div>
      <div className="row-gap wrap">
        {challenge.eligibility === 'pilot-college' ? (
          <span className="pill pilot-pill">🎓 Pilot college{challenge.pilotCollege ? `: ${challenge.pilotCollege}` : ' only'}</span>
        ) : (
          <span className="pill">Open to all students</span>
        )}
        {challenge.certificateOffered && (
          <span className="pill cert-pill">📜 Certificate by {challenge.certificateIssuer || orgNameOf(challenge)}</span>
        )}
      </div>
      {footer || (
        <Link className="btn btn-ghost btn-block" to={`/challenges/${challenge._id}`}>View challenge</Link>
      )}
    </article>
  );
}
