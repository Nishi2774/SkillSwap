import { Link } from 'react-router-dom';

export default function CommunityCard({ community, isMember }) {
  return (
    <article className="card community-card">
      <div className="row-between align-center">
        <span className="pill">{community.type}</span>
        {community.isVerified && (
          <span className="badge badge-completed" title="Verified by the SkillSwap team">✓ Verified</span>
        )}
      </div>
      <h3><Link to={`/communities/${community._id}`}>{community.name}</Link></h3>
      {community.institution && <p className="muted small">{community.institution}</p>}
      {community.description && <p className="muted clamp-3">{community.description}</p>}
      <div className="meta-row">
        <span>👥 {community.members?.length || 0} members</span>
        {isMember && <span className="badge badge-accepted">You are a member</span>}
      </div>
      <Link className="btn btn-ghost btn-block" to={`/communities/${community._id}`}>View community</Link>
    </article>
  );
}
