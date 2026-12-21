import Avatar from './Avatar';
import StatusBadge from './StatusBadge';

// One learning session. Actions are supplied by the parent page.
export default function SessionCard({ session, currentUserId, children }) {
  const iTeach = String(session.teacher?._id || session.teacher) === String(currentUserId);
  const partner = iTeach ? session.learner : session.teacher;
  const when = new Date(session.scheduledAt);
  return (
    <article className="card session-card">
      <div className="row-between align-center wrap">
        <h3>{session.topic}</h3>
        <StatusBadge status={session.status} />
      </div>
      <p className="muted small">
        {session.mentorship?.skill ? `${session.mentorship.skill} · ` : ''}
        {iTeach ? 'You teach' : 'You learn'} · {session.durationHours}h · {session.mode}
        {session.location ? ` · ${session.location}` : ''}
      </p>
      <p className="small">
        📅 {when.toLocaleDateString()} at {when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
        {' '}· 🪙 {session.durationHours} credit{session.durationHours === 1 ? '' : 's'}
        {session.status === 'completed' ? ' transferred' : ' on completion'}
      </p>
      <div className="row-gap align-center">
        <Avatar user={partner} size={30} />
        <span className="small muted">with {partner?.name}</span>
      </div>
      {session.progressNotes && <p className="small">📝 {session.progressNotes}</p>}
      {children && <div className="row-gap session-actions">{children}</div>}
    </article>
  );
}
